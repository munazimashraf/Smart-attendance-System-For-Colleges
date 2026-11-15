import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import bcrypt from "bcrypt";
import { ensureMcaSem3ClassesInDatabase } from "@/lib/sync-timetable";

export const dynamic = "force-dynamic";

// GET: Public list of courses, subjects and departments for student registration
export async function GET() {
  try {
    try {
      await ensureMcaSem3ClassesInDatabase();
    } catch (_e) {}

    const classes = await prisma.class.findMany({
      select: {
        name: true,
        subject: true,
        department: true,
        semester: true,
      },
    });

    const coursesMap = new Map<string, { department: string; subjects: string[] }>();
    const deptSet = new Set<string>();

    classes.forEach((c) => {
      if (c.department) {
        // Normalize any legacy CSE or variation to "Computer Science"
        const normalized = c.department.trim().toUpperCase() === "CSE"
          ? "Computer Science"
          : c.department.trim();
        deptSet.add(normalized);
      }
      if (c.name) {
        const existing = coursesMap.get(c.name) || { department: c.department, subjects: [] };
        if (c.subject && !existing.subjects.includes(c.subject)) {
          existing.subjects.push(c.subject);
        }
        coursesMap.set(c.name, existing);
      }
    });

    // Remove any remaining "CSE" entry and ensure Computer Science is present
    deptSet.delete("CSE");
    deptSet.delete("cse");
    deptSet.delete("Cse");

    if (deptSet.size === 0) {
      deptSet.add("Computer Science");
    }

    const courseList = Array.from(coursesMap.entries()).map(([name, data]) => ({
      courseName: name,
      department: data.department,
      subjects: data.subjects,
    }));

    return NextResponse.json({
      courses: courseList,
      courseNames: Array.from(coursesMap.keys()).sort(),
      departments: Array.from(deptSet).sort(),
    });
  } catch (error) {
    console.error("Fetch registration options error:", error);
    return NextResponse.json({
      courses: [],
      courseNames: ["MCA / MIT"],
      departments: ["Computer Science"],
    });
  }
}

// POST: Student Self-Registration (Pending Admin Confirmation)
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      firstName,
      lastName,
      email,
      password,
      registrationNumber,
      department,
      semester,
      courseName,
      phone,
    } = body;

    if (!firstName?.trim() || !lastName?.trim()) {
      return NextResponse.json(
        { error: "First and Last Name are required" },
        { status: 400 }
      );
    }
    if (!email?.trim()) {
      return NextResponse.json(
        { error: "Email address is required" },
        { status: 400 }
      );
    }
    if (!password || password.length < 6) {
      return NextResponse.json(
        { error: "Password must be at least 6 characters" },
        { status: 400 }
      );
    }
    if (!registrationNumber?.trim()) {
      return NextResponse.json(
        { error: "Student University Roll Number / Registration Number is required" },
        { status: 400 }
      );
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanRegNo = registrationNumber.trim();

    // Check existing email
    const existingEmail = await prisma.user.findUnique({
      where: { email: cleanEmail },
    });
    if (existingEmail) {
      return NextResponse.json(
        { error: "An account with this email address already exists. Please login." },
        { status: 400 }
      );
    }

    // Check existing registration number
    const existingReg = await prisma.user.findUnique({
      where: { registrationNumber: cleanRegNo },
    });
    if (existingReg) {
      return NextResponse.json(
        { error: "A student with this Roll / Registration Number is already registered." },
        { status: 400 }
      );
    }

    // Hash password securely
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create student user with isActive: false (Pending Admin Confirmation)
    const newUser = await prisma.user.create({
      data: {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: cleanEmail,
        password: hashedPassword,
        registrationNumber: cleanRegNo,
        role: "STUDENT",
        department: department?.trim() || "Computer Science",
        semester: semester ? Number(semester) : 1,
        phone: phone?.trim() || null,
        subject: courseName?.trim() || "MCA / MIT", // holds the requested course
        isActive: false, // PENDING CONFIRMATION BY ADMIN
      },
    });

    return NextResponse.json(
      {
        success: true,
        message:
          "Registration submitted successfully! Your account is pending confirmation by the Department Admin / HOD.",
        id: newUser.id,
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error("Student registration error:", error);
    if (error.code === "P2002") {
      return NextResponse.json(
        { error: "Email or Roll Number is already registered." },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: "Internal server error. Please try again." },
      { status: 500 }
    );
  }
}
