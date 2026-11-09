import { randomUUID } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";

export async function POST(request: NextRequest) {
  try {
    const session = await auth() as { user?: { id?: string; role?: string } } | null;
    const user = session?.user as { id?: string; role?: string } | undefined;
    if (!user?.id || !["TEACHER", "HOD", "ADMIN"].includes(user.role || "")) {
      return NextResponse.json({ error: "Only teaching staff can start attendance" }, { status: 403 });
    }

    const { classId } = await request.json();
    if (!classId) {
      return NextResponse.json({ error: "classId is required" }, { status: 400 });
    }

    const classRecord = await prisma.class.findUnique({
      where: { id: classId },
      include: { timetableEntries: { where: { isActive: true } } },
    });
    if (!classRecord || (user.role === "TEACHER" && classRecord.teacherId !== user.id)) {
      return NextResponse.json({ error: "You cannot start attendance for this class" }, { status: 403 });
    }

    const now = new Date();
    const currentDay = now.getDay();
    const currentMinutes = now.getHours() * 60 + now.getMinutes();
    const activeSlot = classRecord.timetableEntries.find((slot) => {
      const start = slot.startTime.getHours() * 60 + slot.startTime.getMinutes();
      const end = slot.endTime.getHours() * 60 + slot.endTime.getMinutes();
      return slot.dayOfWeek === currentDay && currentMinutes >= start && currentMinutes < end;
    });
    if (!activeSlot) {
      return NextResponse.json({
        error: "QR attendance is only available during this class's assigned time slot",
      }, { status: 403 });
    }
    const expiresAt = new Date(now);
    expiresAt.setHours(activeSlot.endTime.getHours(), activeSlot.endTime.getMinutes(), 0, 0);

    await prisma.attendanceSession.updateMany({
      where: { classId, active: true },
      data: { active: false },
    });

    const attendanceSession = await prisma.attendanceSession.create({
      data: {
        token: randomUUID(),
        classId,
        teacherId: user.id,
        expiresAt,
      },
    });

    return NextResponse.json({
      token: attendanceSession.token,
      expiresAt: attendanceSession.expiresAt,
    }, { status: 201 });
  } catch (error) {
    console.error("Start attendance session error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session = await auth() as { user?: { id?: string; role?: string } } | null;
    const user = session?.user;
    if (!user?.id || !["TEACHER", "ADMIN"].includes(user.role || "")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const { classId } = await request.json();
    const result = await prisma.attendanceSession.updateMany({
      where: {
        classId,
        active: true,
        ...(user.role === "TEACHER" ? { teacherId: user.id } : {}),
      },
      data: { active: false },
    });
    return NextResponse.json({ deactivated: result.count > 0 });
  } catch (error) {
    console.error("Deactivate attendance session error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
