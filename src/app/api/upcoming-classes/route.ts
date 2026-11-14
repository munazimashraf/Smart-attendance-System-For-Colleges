import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { getTimeMinutes, formatTimeOnly } from "@/lib/timetable";
import { getCancellation } from "@/lib/class-cancellations";

export const dynamic = "force-dynamic";

const DAY_IN_MS = 24 * 60 * 60 * 1000;
const DAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function getNextOccurrence(dayOfWeek: number, startTime: Date, now: Date) {
  // Use local day-of-week so the comparison is done in the user's timezone
  const localNow = new Date(now.toLocaleString("en-US", { timeZone: "Asia/Kolkata" }));
  const daysUntil = (dayOfWeek - localNow.getDay() + 7) % 7;

  // Build a date in IST for the target day+time
  const istOffset = 5.5 * 60 * 60 * 1000; // IST = UTC+5:30
  const utcNow = now.getTime();
  const istNow = new Date(utcNow + istOffset);

  const next = new Date(istNow);
  next.setDate(istNow.getDate() + daysUntil);

  // startTime stored as 1970-01-01T HH:MM:00.000Z — read hours/minutes as UTC
  const minutes = getTimeMinutes(startTime);
  next.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);

  // Convert back to real UTC Date for comparison
  const nextUTC = new Date(next.getTime() - istOffset);

  if (nextUTC <= now) {
    return new Date(nextUTC.getTime() + 7 * DAY_IN_MS);
  }

  return nextUTC;
}

export async function GET(_request: NextRequest) {
  try {
    const session = await auth();
    const user = session?.user as { id?: string; role?: string } | undefined;
    const where: Record<string, unknown> = {};

    if (!user?.id) {
      return NextResponse.json([]);
    }

    if (user.role === "TEACHER") {
      where.teacherId = user.id;
    } else if (user.role === "STUDENT") {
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
    const rawUpcoming = classes
      .flatMap((classRecord) =>
        classRecord.timetableEntries.map((slot) => {
          const nextStart = getNextOccurrence(slot.dayOfWeek, slot.startTime, now);
          const dayName = DAY_SHORT[slot.dayOfWeek] || DAY_SHORT[nextStart.getDay()];
          return {
            id: slot.id,
            classId: classRecord.id,
            className: classRecord.name,
            section: classRecord.section,
            subject: classRecord.subject,
            room: slot.room,
            dayOfWeek: slot.dayOfWeek,
            dayName,
            startTime: nextStart,
            endTime: slot.endTime,
            timeString: `${formatTimeOnly(slot.startTime)} - ${formatTimeOnly(slot.endTime)}`,
          };
        })
      )
      .sort((a, b) => a.startTime.getTime() - b.startTime.getTime())
      .slice(0, 3);

    const upcoming = await Promise.all(
      rawUpcoming.map(async (item) => {
        const dateStr = item.startTime.toISOString().split("T")[0];
        const cancellation = await getCancellation(item.classId, dateStr);
        return {
          ...item,
          startTime: item.startTime.toISOString(),
          isCancelled: !!cancellation,
          cancelReason: cancellation?.reason || null,
          cancelledBy: cancellation?.teacherName || null,
        };
      })
    );

    return NextResponse.json(upcoming);
  } catch (error) {
    console.error("Get upcoming classes error:", error);
    return NextResponse.json(
      { error: "Failed to load upcoming classes" },
      { status: 500 }
    );
  }
}
