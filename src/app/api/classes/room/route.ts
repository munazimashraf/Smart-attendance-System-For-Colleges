import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { saveRoomOverride, removeRoomOverride, getRoomOverride, RoomOverride } from "@/lib/room-overrides";

export const dynamic = "force-dynamic";

function getTodayString(): string {
  const d = new Date();
  const istOffset = 5.5 * 60 * 60 * 1000;
  const ist = new Date(d.getTime() + istOffset);
  return ist.toISOString().split("T")[0];
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const classId = searchParams.get("classId");
    const date = searchParams.get("date") || getTodayString();

    if (!classId) {
      return NextResponse.json({ error: "classId is required" }, { status: 400 });
    }

    const override = await getRoomOverride(classId, date);
    return NextResponse.json({
      hasOverride: !!override,
      override: override || null,
    });
  } catch (err: any) {
    console.error("Error getting room override:", err);
    return NextResponse.json({ error: "Failed to check room override" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    const user = session?.user as { id?: string; role?: string; firstName?: string; lastName?: string; name?: string } | undefined;

    if (!user?.id || !["TEACHER", "HOD", "ADMIN"].includes(user.role || "")) {
      return NextResponse.json({ error: "Only teaching staff and admins can customize room numbers" }, { status: 403 });
    }

    const body = await request.json();
    const { classId, room: inputRoom, date: inputDate } = body;

    if (!classId) {
      return NextResponse.json({ error: "classId is required" }, { status: 400 });
    }

    const newRoom = (inputRoom || "").trim();
    if (!newRoom) {
      return NextResponse.json({ error: "Room number/name cannot be empty" }, { status: 400 });
    }

    const date = inputDate || getTodayString();

    const classRecord = await prisma.class.findUnique({
      where: { id: classId },
      include: {
        teacher: { select: { id: true, firstName: true, lastName: true } },
        timetableEntries: {
          where: { isActive: true },
          select: { room: true },
          take: 1,
        },
      },
    });

    if (!classRecord) {
      return NextResponse.json({ error: "Class not found" }, { status: 404 });
    }

    // If teacher, verify they teach this class (or unassigned class)
    if (user.role === "TEACHER" && classRecord.teacherId && classRecord.teacherId !== user.id) {
      return NextResponse.json({ error: "You can only customize rooms for your own classes" }, { status: 403 });
    }

    const originalRoom = classRecord.timetableEntries[0]?.room || null;
    const teacherName = user.name || `${user.firstName || classRecord.teacher?.firstName || "Teacher"} ${user.lastName || classRecord.teacher?.lastName || ""}`.trim();

    const override: RoomOverride = {
      classId,
      date,
      room: newRoom,
      originalRoom,
      teacherId: user.id,
      teacherName,
      updatedAt: new Date().toISOString(),
    };

    await saveRoomOverride(override);

    return NextResponse.json({
      success: true,
      message: `Room changed to "${newRoom}" for today only. Scheduled timetable room will resume automatically tomorrow.`,
      override,
    });
  } catch (err: any) {
    console.error("Error setting room override:", err);
    return NextResponse.json({ error: err?.message || "Failed to update classroom" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session = await auth();
    const user = session?.user as { id?: string; role?: string } | undefined;

    if (!user?.id || !["TEACHER", "HOD", "ADMIN"].includes(user.role || "")) {
      return NextResponse.json({ error: "Only teaching staff and admins can reset room numbers" }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    let classId = searchParams.get("classId");
    let date = searchParams.get("date") || getTodayString();

    if (!classId) {
      try {
        const body = await request.json();
        classId = body.classId;
        if (body.date) date = body.date;
      } catch {}
    }

    if (!classId) {
      return NextResponse.json({ error: "classId is required" }, { status: 400 });
    }

    await removeRoomOverride(classId, date);

    return NextResponse.json({
      success: true,
      message: "Room reverted back to regular scheduled timetable room.",
    });
  } catch (err: any) {
    console.error("Error removing room override:", err);
    return NextResponse.json({ error: "Failed to reset room override" }, { status: 500 });
  }
}
