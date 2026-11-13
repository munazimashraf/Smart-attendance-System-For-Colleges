import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { getTimeMinutes } from "@/lib/timetable";

const DAY_IN_MS = 24 * 60 * 60 * 1000;

function getNextOccurrence(dayOfWeek: number, startTime: Date, now: Date) {
  const daysUntil = (dayOfWeek - now.getDay() + 7) % 7;
  const next = new Date(now);
  next.setDate(now.getDate() + daysUntil);
  const minutes = getTimeMinutes(startTime);
  next.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);

  if (next <= now) {
    next.setTime(next.getTime() + 7 * DAY_IN_MS);
  }

  return next;
}

export async function GET(_request: NextRequest) {
  try {
    const session = await auth();
    const user = session?.user as { id?: string; role?: string } | undefined;
    const where: Record<string, unknown> = {};

    if (!user?.id || !["TEACHER", "STUDENT"].includes(user.role || "")) {
      return NextResponse.json([]);
    }

    if (user.role === "TEACHER") {
      where.teacherId = user.id;
    } else {
      where.studentClasses = { some: { studentId: user.id } };
    }

    const classes = await prisma.class.findMany({
      where,
      select: {
        id: true,
        name: true,
        section: true,
        subject: true,
        timetableEntries: {
          where: { isActive: true },
          select: {
            id: true,
            dayOfWeek: true,
            startTime: true,
            endTime: true,
            room: true,
          },
        },
      },
    });

    const now = new Date();
    const upcoming = classes
      .flatMap((classRecord) =>
        classRecord.timetableEntries.map((slot) => ({
          id: slot.id,
          classId: classRecord.id,
          className: classRecord.name,
          section: classRecord.section,
          subject: classRecord.subject,
          room: slot.room,
          dayOfWeek: slot.dayOfWeek,
          startTime: getNextOccurrence(slot.dayOfWeek, slot.startTime, now),
          endTime: slot.endTime,
        }))
      )
      .sort((a, b) => a.startTime.getTime() - b.startTime.getTime())
      .slice(0, 1)
      .map((item) => ({
        ...item,
        startTime: item.startTime.toISOString(),
      }));

    return NextResponse.json(upcoming);
  } catch (error) {
    console.error("Get upcoming classes error:", error);
    return NextResponse.json(
      { error: "Failed to load upcoming classes" },
      { status: 500 }
    );
  }
}
