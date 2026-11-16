import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { finalizeSessionAttendance } from "@/lib/attendance-finalize";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const session = (await auth()) as { user?: { id?: string; role?: string } } | null;
    const user = session?.user as { id?: string; role?: string } | undefined;
    if (!user?.id || !["TEACHER", "HOD", "ADMIN"].includes(user.role || "")) {
      return NextResponse.json({ error: "Only teaching staff and admins can mark attendance" }, { status: 403 });
    }

    const body = await request.json();

    // Support action: "finalize" to mark all remaining non-checked-in students absent
    if (body.action === "finalize" && body.classId) {
      const stats = await finalizeSessionAttendance(body.classId, body.date);
      return NextResponse.json({
        success: true,
        message: `Attendance finalized. ${stats.markedAbsentCount} absent student(s) recorded.`,
        ...stats,
      });
    }

    const { studentId, classId, status, date } = body;
    if (!studentId || !classId || !["PRESENT", "ABSENT", "LATE"].includes(status)) {
      return NextResponse.json(
        { error: "studentId, classId and a valid status are required" },
        { status: 400 }
      );
    }

    const classRecord = await prisma.class.findUnique({ where: { id: classId } });
    if (!classRecord) {
      return NextResponse.json({ error: "Class not found" }, { status: 404 });
    }

    if (user.role === "TEACHER" && classRecord.teacherId && classRecord.teacherId !== user.id) {
      return NextResponse.json({ error: "You cannot mark attendance for this class" }, { status: 403 });
    }

    // Auto-ensure enrollment or allow manual override
    const enrollment = await prisma.studentClass.findUnique({
      where: { studentId_classId: { studentId, classId } },
    });
    if (!enrollment) {
      // Check if student exists
      const studentExists = await prisma.user.findUnique({ where: { id: studentId } });
      if (!studentExists) {
        return NextResponse.json({ error: "Student not found" }, { status: 404 });
      }
      if (studentExists.role === "STUDENT") {
        await prisma.studentClass.create({
          data: { studentId, classId },
        }).catch(() => {});
      }
    }

    const dateStr = typeof date === "string" ? date.split("T")[0] : new Date().toISOString().split("T")[0];
    const dateKey = new Date(`${dateStr}T00:00:00.000Z`);

    const remarksText =
      status === "PRESENT" ? "Marked present by teacher" : "Marked absent by teacher";

    const attendance = await prisma.attendance.upsert({
      where: {
        studentId_classId_date: {
          studentId,
          classId,
          date: dateKey,
        },
      },
      update: {
        status,
        checkInTime: status === "PRESENT" ? new Date() : null,
        method: "MANUAL",
        remarks: remarksText,
      },
      create: {
        studentId,
        classId,
        status,
        date: dateKey,
        checkInTime: status === "PRESENT" ? new Date() : null,
        method: "MANUAL",
        remarks: remarksText,
      },
    });

    return NextResponse.json(attendance, { status: 201 });
  } catch (error) {
    console.error("Mark attendance error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const classId = searchParams.get("classId");
    const dateStr = searchParams.get("date") || new Date().toISOString().split("T")[0];

    if (!classId) {
      return NextResponse.json({ error: "classId is required" }, { status: 400 });
    }

    const dateClean = dateStr.split("T")[0];
    const startOfDay = new Date(`${dateClean}T00:00:00.000Z`);
    const endOfDay = new Date(startOfDay.getTime() + 24 * 60 * 60 * 1000);

    const attendance = await prisma.attendance.findMany({
      where: {
        classId: classId,
        date: {
          gte: startOfDay,
          lt: endOfDay,
        },
      },
      include: {
        student: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            registrationNumber: true,
            role: true,
          },
        },
      },
      orderBy: [{ checkInTime: "asc" }, { student: { registrationNumber: "asc" } }],
    });

    return NextResponse.json(attendance);
  } catch (error) {
    console.error("Get attendance error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
