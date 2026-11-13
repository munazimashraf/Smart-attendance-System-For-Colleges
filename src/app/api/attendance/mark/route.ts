import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";

export async function POST(request: NextRequest) {
  try {
    const session = await auth() as { user?: { id?: string; role?: string } } | null;
    const user = session?.user as { id?: string; role?: string } | undefined;
    if (!user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { studentId, classId, status, date } = await request.json();
    if (!studentId || !classId || !["PRESENT", "ABSENT", "LATE"].includes(status)) {
      return NextResponse.json({ error: "studentId, classId and a valid status are required" }, { status: 400 });
    }

    const classRecord = await prisma.class.findUnique({ where: { id: classId } });
    if (!classRecord || (user.role === "TEACHER" && classRecord.teacherId !== user.id)) {
      return NextResponse.json({ error: "You cannot mark attendance for this class" }, { status: 403 });
    }
    const enrollment = await prisma.studentClass.findUnique({
      where: { studentId_classId: { studentId, classId } },
    });
    if (!enrollment) {
      return NextResponse.json({ error: "Student is not enrolled in this class" }, { status: 400 });
    }
    const dateKey = typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date)
      ? new Date(`${date}T00:00:00`)
      : new Date(date);
    if (Number.isNaN(dateKey.getTime())) {
      return NextResponse.json({ error: "Invalid attendance date" }, { status: 400 });
    }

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
        checkInTime: new Date(),
      },
      create: {
        studentId,
        classId,
        status,
        date: dateKey,
        checkInTime: new Date(),
        method: "MANUAL",
      },
    });

    return NextResponse.json(attendance, { status: 201 });
  } catch (error) {
    console.error("Mark attendance error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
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

    const startOfDay = new Date(dateStr);
    startOfDay.setHours(0, 0, 0, 0);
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
          },
        },
      },
      orderBy: { checkInTime: "asc" },
    });

    return NextResponse.json(attendance);
  } catch (error) {
    console.error("Get attendance error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
