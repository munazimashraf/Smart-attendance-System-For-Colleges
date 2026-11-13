import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import crypto from "crypto";

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userRole = (session.user as any)?.role;
    const userId = (session.user as any)?.id;
    const userDept = (session.user as any)?.department || "Computer Science";

    if (userRole !== "TEACHER" && userRole !== "ADMIN" && userRole !== "HOD") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json();
    const { name, subject, semester, section, department } = body;

    if (!name || !name.trim()) {
      return NextResponse.json({ error: "Class name is required" }, { status: 400 });
    }

    if (!subject || !subject.trim()) {
      return NextResponse.json({ error: "Subject is required" }, { status: 400 });
    }

    const cleanName = name.trim();
    const cleanSubject = subject.trim();
    const cleanSemester = parseInt(semester, 10) || 1;
    const cleanDept = (department && department.trim()) || userDept;

    // Handle section uniqueness
    let cleanSection = section && section.trim() ? section.trim() : "Temp";
    const existing = await prisma.class.findFirst({
      where: {
        name: cleanName,
        section: cleanSection,
        subject: cleanSubject,
        department: cleanDept,
      },
    });

    if (existing) {
      // Append formatted time so it remains unique
      const timeStr = new Date().toLocaleTimeString("en-GB", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });
      cleanSection = `${cleanSection} (${timeStr})`;
    }

    // Create the class
    const newClass = await prisma.class.create({
      data: {
        name: cleanName,
        subject: cleanSubject,
        section: cleanSection,
        semester: cleanSemester,
        department: cleanDept,
        teacherId: userId,
      },
      include: {
        teacher: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
      },
    });

    // Auto-create active attendance session for this quick class
    const token = crypto.randomUUID();
    const expiresAt = new Date(Date.now() + 2 * 60 * 60 * 1000); // 2 hours
    const attendanceSession = await prisma.attendanceSession.create({
      data: {
        token,
        classId: newClass.id,
        teacherId: userId,
        active: true,
        expiresAt,
      },
    });

    return NextResponse.json(
      {
        success: true,
        class: newClass,
        session: attendanceSession,
        message: "Quick class created and QR session activated successfully",
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error("Create quick class error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to create quick class" },
      { status: 500 }
    );
  }
}
