import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authConfig } from "@/lib/auth-config";
import prisma from "@/lib/prisma";
import bcrypt from "bcrypt";
import Papa from "papaparse";
import crypto from "crypto";

interface StudentRow {
  firstname?: string;
  lastname?: string;
  email?: string;
  registrationnumber?: string;
  department?: string;
  semester?: string;
  password?: string;
  course?: string;
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authConfig);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userRole = (session.user as any).role;
    const userDepartment = (session.user as any).department || "Computer Science";

    // Only HOD and ADMIN can bulk import
    if (userRole !== "HOD" && userRole !== "ADMIN") {
      return NextResponse.json(
        { error: "Only HOD and ADMIN can bulk import students" },
        { status: 403 }
      );
    }

    let rows: StudentRow[] = [];
    const contentType = request.headers.get("content-type") || "";

    if (contentType.includes("application/json")) {
      const jsonBody = await request.json();
      if (Array.isArray(jsonBody.students)) {
        rows = jsonBody.students;
      } else if (typeof jsonBody.csvText === "string") {
        const parsed = Papa.parse<StudentRow>(jsonBody.csvText, {
          header: true,
          skipEmptyLines: true,
          transformHeader: (h) => h.trim().toLowerCase().replace(/\s+/g, ""),
        });
        rows = parsed.data;
      } else {
        return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
      }
    } else {
      const formData = await request.formData();
      const file = formData.get("file") as File;

      if (!file) {
        return NextResponse.json({ error: "No file provided" }, { status: 400 });
      }

      const csvText = await file.text();
      const parsed = Papa.parse<StudentRow>(csvText, {
        header: true,
        skipEmptyLines: true,
        transformHeader: (h) => h.trim().toLowerCase().replace(/\s+/g, ""),
      });

      if (parsed.errors.length > 0 && parsed.data.length === 0) {
        return NextResponse.json(
          { error: "Invalid CSV format", details: parsed.errors },
          { status: 400 }
        );
      }
      rows = parsed.data;
    }

    if (rows.length === 0) {
      return NextResponse.json({ error: "No student records found in input" }, { status: 400 });
    }

    // 1. Pre-compute standard password hash once to eliminate CPU bottleneck
    const defaultPasswordHash = await bcrypt.hash("Demo@123", 10);
    const passwordCache = new Map<string, string>();
    passwordCache.set("Demo@123", defaultPasswordHash);

    // 2. Pre-fetch all existing emails & roll numbers in a single bulk query
    const allEmails = rows
      .map((r) => r.email?.trim().toLowerCase())
      .filter(Boolean) as string[];

    const allRolls = rows
      .map((r) => r.registrationnumber?.trim())
      .filter(Boolean) as string[];

    const [existingUsersByEmail, existingUsersByRoll] = await Promise.all([
      allEmails.length > 0
        ? prisma.user.findMany({
            where: { email: { in: allEmails, mode: "insensitive" } },
            select: { email: true },
          })
        : [],
      allRolls.length > 0
        ? prisma.user.findMany({
            where: { registrationNumber: { in: allRolls, mode: "insensitive" } },
            select: { registrationNumber: true },
          })
        : [],
    ]);

    const existingEmailsSet = new Set(
      existingUsersByEmail.map((u) => u.email.toLowerCase())
    );
    const existingRollsSet = new Set(
      existingUsersByRoll
        .map((u) => u.registrationNumber?.toLowerCase())
        .filter(Boolean) as string[]
    );

    // 3. Pre-fetch all course classes in a single query
    const courseNames = Array.from(
      new Set(rows.map((r) => r.course?.trim()).filter(Boolean) as string[])
    );

    const courseClassesMap = new Map<string, string[]>();
    if (courseNames.length > 0) {
      const classes = await prisma.class.findMany({
        where: { name: { in: courseNames } },
        select: { id: true, name: true },
      });
      for (const c of classes) {
        const list = courseClassesMap.get(c.name) || [];
        list.push(c.id);
        courseClassesMap.set(c.name, list);
      }
    }

    // 4. Validate and build bulk insert list in-memory (O(N) CPU, 0ms latency)
    const studentsToCreate: any[] = [];
    const enrollmentsToCreate: any[] = [];
    const createdInfo: any[] = [];
    const errors: string[] = [];

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const rowNum = i + 1;

      if (!row.firstname || !row.lastname || !row.email) {
        errors.push(`Row ${rowNum}: Missing First Name, Last Name, or Email`);
        continue;
      }

      const cleanEmail = row.email.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        errors.push(`Row ${rowNum}: Invalid email format (${row.email})`);
        continue;
      }

      if (existingEmailsSet.has(cleanEmail)) {
        errors.push(`Row ${rowNum}: Email already exists (${row.email})`);
        continue;
      }

      const cleanRoll = row.registrationnumber?.trim() || null;
      if (cleanRoll && existingRollsSet.has(cleanRoll.toLowerCase())) {
        errors.push(`Row ${rowNum}: Roll Number already exists (${cleanRoll})`);
        continue;
      }

      const rawPass = row.password?.trim() || "Demo@123";
      let hashedPassword = passwordCache.get(rawPass);
      if (!hashedPassword) {
        hashedPassword = await bcrypt.hash(rawPass, 10);
        passwordCache.set(rawPass, hashedPassword);
      }

      const studentDepartment = row.department?.trim() || userDepartment;
      const studentSemester = row.semester ? parseInt(row.semester, 10) || 1 : 1;
      const studentId = crypto.randomUUID();

      existingEmailsSet.add(cleanEmail);
      if (cleanRoll) {
        existingRollsSet.add(cleanRoll.toLowerCase());
      }

      studentsToCreate.push({
        id: studentId,
        firstName: row.firstname.trim(),
        lastName: row.lastname.trim(),
        email: cleanEmail,
        password: hashedPassword,
        role: "STUDENT",
        department: studentDepartment,
        semester: studentSemester,
        registrationNumber: cleanRoll,
        isActive: true,
      });

      // Prepare enrollments for course classes
      const courseName = row.course?.trim();
      if (courseName && courseClassesMap.has(courseName)) {
        const classIds = courseClassesMap.get(courseName) || [];
        for (const classId of classIds) {
          enrollmentsToCreate.push({
            studentId,
            classId,
          });
        }
      }

      createdInfo.push({
        id: studentId,
        email: cleanEmail,
        name: `${row.firstname.trim()} ${row.lastname.trim()}`,
        rollNumber: cleanRoll || "-",
      });
    }

    // 5. High-speed Bulk Insertion into DB (1 single batch SQL command)
    if (studentsToCreate.length > 0) {
      await prisma.user.createMany({
        data: studentsToCreate,
        skipDuplicates: true,
      });

      if (enrollmentsToCreate.length > 0) {
        await prisma.studentClass.createMany({
          data: enrollmentsToCreate,
          skipDuplicates: true,
        });
      }
    }

    return NextResponse.json({
      message: `Processed ${rows.length} rows: ${studentsToCreate.length} successfully added in bulk, ${errors.length} skipped.`,
      success: studentsToCreate.length,
      failed: errors.length,
      errors,
      created: createdInfo,
    });
  } catch (error: any) {
    console.error("Bulk import error:", error);
    return NextResponse.json(
      { error: "Failed to process import", detail: error?.message },
      { status: 500 }
    );
  }
}
