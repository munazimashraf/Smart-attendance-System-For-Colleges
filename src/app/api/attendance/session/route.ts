import { randomUUID } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { generateDynamicQrPayload, QR_INTERVAL_MS, registerSessionLimit } from "@/lib/dynamic-qr";
import { finalizeSessionAttendance } from "@/lib/attendance-finalize";

export async function POST(request: NextRequest) {
  try {
    const session = await auth() as { user?: { id?: string; role?: string } } | null;
    const user = session?.user as { id?: string; role?: string } | undefined;
    if (!user?.id || !["TEACHER", "HOD", "ADMIN"].includes(user.role || "")) {
      return NextResponse.json({ error: "Only teaching staff can start attendance" }, { status: 403 });
    }

    const { classId, maxStudents } = await request.json();
    if (!classId) {
      return NextResponse.json({ error: "classId is required" }, { status: 400 });
    }

    const classRecord = await prisma.class.findUnique({
      where: { id: classId },
    });
    if (!classRecord || (user.role === "TEACHER" && classRecord.teacherId !== user.id)) {
      return NextResponse.json({ error: "You cannot start attendance for this class" }, { status: 403 });
    }

    // Teachers may take attendance outside the scheduled timetable. The QR is
    // still short-lived and rotates from the teacher page.
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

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

    // Save maxStudents limit if specified
    const limitNum = typeof maxStudents === "number" ? maxStudents : parseInt(maxStudents, 10);
    if (!isNaN(limitNum) && limitNum > 0) {
      registerSessionLimit(attendanceSession.token, limitNum, classId);
    }

    const dynamicCode = generateDynamicQrPayload(attendanceSession.token);

    return NextResponse.json({
      token: attendanceSession.token,
      dynamicCode,
      intervalMs: QR_INTERVAL_MS,
      maxStudents: limitNum > 0 ? limitNum : null,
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

    // Auto-mark absent for all enrolled students who didn't scan QR
    const todayStr = new Date().toISOString().split("T")[0];
    const finalizeStats = await finalizeSessionAttendance(classId, todayStr);

    return NextResponse.json({
      deactivated: result.count > 0,
      markedAbsentCount: finalizeStats.markedAbsentCount,
      totalEnrolled: finalizeStats.totalEnrolled,
    });
  } catch (error) {
    console.error("Deactivate attendance session error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
