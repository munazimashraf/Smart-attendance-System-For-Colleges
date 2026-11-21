import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { timeOnly } from "@/lib/timetable";

// Update a class
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ classId: string }> }
) {
  try {
    const session = await auth();
    const role = (session?.user as any)?.role;
    
    if (role !== "ADMIN" && role !== "HOD") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { classId } = await params;
    const { name, section, subject, semester, teacherId, dayOfWeek, startTime, endTime } = await request.json();

    let finalTeacherId = teacherId;
    if (!finalTeacherId) {
      const sessionUserId = (session?.user as any)?.id;
      const fallbackAdmin =
        (sessionUserId ? await prisma.user.findUnique({ where: { id: sessionUserId } }) : null) ||
        (await prisma.user.findFirst({ where: { role: { in: ["ADMIN", "HOD"] } } }));
      finalTeacherId = fallbackAdmin?.id;
    }

    const updatedClass = await prisma.class.update({
      where: { id: classId },
      data: {
        name,
        section,
        subject,
        semester,
        teacherId: finalTeacherId,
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
    if (Number.isInteger(dayOfWeek) && startTime && endTime && finalTeacherId) {
      await prisma.timetable.upsert({
        where: {
          classId_teacherId_dayOfWeek_startTime: {
            classId,
            teacherId: finalTeacherId,
            dayOfWeek,
            startTime: timeOnly(startTime),
          },
        },
        update: { endTime: timeOnly(endTime), isActive: true },
        create: {
          classId,
          teacherId: finalTeacherId,
          dayOfWeek,
          startTime: timeOnly(startTime),
          endTime: timeOnly(endTime),
        },
      });
    }

    return NextResponse.json(updatedClass);
  } catch (error) {
    console.error("Update class error:", error);
    return NextResponse.json(
      { error: "Failed to update class" },
      { status: 500 }
    );
  }
}

// Delete a class
export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ classId: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const role = (session.user as any)?.role;
    const userId = (session.user as any)?.id;
    const { classId } = await params;

    const existingClass = await prisma.class.findUnique({
      where: { id: classId },
    });

    if (!existingClass) {
      return NextResponse.json({ error: "Class not found" }, { status: 404 });
    }

    // Admins and HODs can delete, or a Teacher can delete their own class
    const isAuthorized =
      role === "ADMIN" ||
      role === "HOD" ||
      (role === "TEACHER" && existingClass.teacherId === userId);

    if (!isAuthorized) {
      return NextResponse.json({ error: "Forbidden: You cannot delete this class" }, { status: 403 });
    }

    // Clean up all related records safely
    await prisma.attendanceSession.deleteMany({
      where: { classId },
    });

    await prisma.attendance.deleteMany({
      where: { classId },
    });

    await prisma.studentClass.deleteMany({
      where: { classId },
    });

    await prisma.timetable.deleteMany({
      where: { classId },
    });

    // Delete the class
    await prisma.class.delete({
      where: { id: classId },
    });

    return NextResponse.json({ message: "Class deleted successfully" });
  } catch (error) {
    console.error("Delete class error:", error);
    return NextResponse.json(
      { error: "Failed to delete class" },
      { status: 500 }
    );
  }
}
