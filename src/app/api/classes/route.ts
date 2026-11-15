import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { timeOnly } from "@/lib/timetable";
import { syncStudentCourseEnrollments } from "@/lib/sync-timetable";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const department = searchParams.get("department");
    const semester = searchParams.get("semester");
    const includeStudents = searchParams.get("includeStudents") === "true";
    const studentId = searchParams.get("studentId");
    const all = searchParams.get("all") === "true";

    const where: any = {};
    if (department) where.department = department;
    if (semester) where.semester = parseInt(semester);
    if (studentId) {
      where.studentClasses = { some: { studentId } };
    }

    // Filter by role
    const userRole = (session.user as any)?.role;
    const userId = (session.user as any)?.id;
    const userDepartment = (session.user as any)?.department;
    
    if (!all) {
      if (userRole === "TEACHER") {
        where.teacherId = userId;
        try {
          await syncStudentCourseEnrollments();
        } catch (_syncErr) {}
      } else if (userRole === "HOD" && !department) {
        where.department = userDepartment;
      } else if (userRole === "STUDENT" && !studentId) {
        try {
          await syncStudentCourseEnrollments(userId);
        } catch (_syncErr) {}
        where.studentClasses = { some: { studentId: userId } };
      }
    }

    const classes = await prisma.class.findMany({
      where,
      include: {
        teacher: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        studentClasses: includeStudents
          ? {
              include: {
                student: {
                  select: {
                    id: true,
                    firstName: true,
                    lastName: true,
                    email: true,
                  },
                },
              },
            }
          : {
              select: { id: true },
            },
        timetableEntries: {
          where: { isActive: true },
          orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
        },
      },
    });

    return NextResponse.json(classes);
  } catch (error) {
    console.error("Get classes error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    const userRole = (session?.user as any)?.role;
    if (userRole !== "ADMIN" && userRole !== "HOD") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { name, section, subject, department, semester, teacherId, slots } =
      await request.json();

    if (!Array.isArray(slots) || slots.length === 0) {
      return NextResponse.json({ error: "At least one class time slot is required" }, { status: 400 });
    }
    const timetableData = slots.map((slot) => ({
      dayOfWeek: Number(slot.dayOfWeek),
      startTime: timeOnly(slot.startTime),
      endTime: timeOnly(slot.endTime),
      room: typeof slot.room === "string" && slot.room.trim() ? slot.room.trim() : null,
    }));
    if (timetableData.some((slot) =>
      !Number.isInteger(slot.dayOfWeek) || slot.dayOfWeek < 0 || slot.dayOfWeek > 6 ||
      Number.isNaN(slot.startTime.getTime()) || Number.isNaN(slot.endTime.getTime()) ||
      slot.endTime <= slot.startTime
    )) {
      return NextResponse.json({ error: "Every class time slot must have a valid day, start time, and end time" }, { status: 400 });
    }
    const uniqueSlots = new Set(timetableData.map((slot) => `${slot.dayOfWeek}-${slot.startTime.toISOString()}`));
    if (uniqueSlots.size !== timetableData.length) {
      return NextResponse.json({ error: "The same day and start time cannot be added more than once." }, { status: 400 });
    }

    const newClass = await prisma.$transaction(async (tx) => {
      const created = await tx.class.create({
        data: { name, section, subject, department, semester, teacherId },
      });
      for (const slot of timetableData) {
        await tx.timetable.create({
          data: { ...slot, classId: created.id, teacherId },
        });
      }
      return created;
    });

    return NextResponse.json(newClass, { status: 201 });
  } catch (error: any) {
    console.error("Create class error:", error);
    if (error?.code === "P2002") {
      return NextResponse.json(
        { error: "A class with this name, section, subject, and department already exists." },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { error: error?.message || "Internal server error" },
      { status: 500 }
    );
  }
}
