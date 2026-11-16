import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { getTimeMinutes, formatTimeOnly } from "@/lib/timetable";
import { getCancellation } from "@/lib/class-cancellations";
import { getRoomOverride } from "@/lib/room-overrides";

export const dynamic = "force-dynamic";

const DAY_IN_MS = 24 * 60 * 60 * 1000;
const DAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export async function GET(_request: NextRequest) {
  try {
    const session = await auth();
    const user = session?.user as { id?: string; role?: string } | undefined;
    const where: Record<string, unknown> = {};

    if (!user?.id) {
      return NextResponse.json({ ongoingClass: null, upcomingClasses: [] });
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
    // Use IST (UTC+5:30) for schedule calculations
    const istOffset = 5.5 * 60 * 60 * 1000;
    const istNow = new Date(now.getTime() + istOffset);
    const currentDayOfWeek = istNow.getUTCDay(); // 0 = Sun, 1 = Mon, ..., 6 = Sat
    const todayStr = istNow.toISOString().split("T")[0]; // YYYY-MM-DD in IST

    // Start of today in UTC for IST 00:00:00
    const startOfTodayISTinUTC =
      Date.UTC(istNow.getUTCFullYear(), istNow.getUTCMonth(), istNow.getUTCDate(), 0, 0, 0, 0) - istOffset;

    let ongoingCandidate: any = null;
    const upcomingCandidates: any[] = [];

    for (const classRecord of classes) {
      for (const slot of classRecord.timetableEntries) {
        const startMinutes = getTimeMinutes(slot.startTime);
        const endMinutes = getTimeMinutes(slot.endTime);

        // Check if this slot belongs to today
        if (slot.dayOfWeek === currentDayOfWeek) {
          const startTodayUTC = new Date(startOfTodayISTinUTC + startMinutes * 60 * 1000);
          const endTodayUTC = new Date(startOfTodayISTinUTC + endMinutes * 60 * 1000);

          // 1. Is this class currently ONGOING right now?
          if (now.getTime() >= startTodayUTC.getTime() && now.getTime() < endTodayUTC.getTime()) {
            const timeRemainingMs = endTodayUTC.getTime() - now.getTime();
            const totalDurationMinutes = Math.round((endTodayUTC.getTime() - startTodayUTC.getTime()) / 60000);
            const elapsedMinutes = Math.round((now.getTime() - startTodayUTC.getTime()) / 60000);

            // If there are multiple, keep the one with least remaining time
            if (!ongoingCandidate || timeRemainingMs < ongoingCandidate.timeRemainingMs) {
              ongoingCandidate = {
                id: slot.id,
                classId: classRecord.id,
                className: classRecord.name,
                section: classRecord.section,
                subject: classRecord.subject,
                room: slot.room,
                dayOfWeek: slot.dayOfWeek,
                dayName: DAY_SHORT[slot.dayOfWeek],
                startTime: startTodayUTC,
                endTime: endTodayUTC,
                timeString: `${formatTimeOnly(slot.startTime)} - ${formatTimeOnly(slot.endTime)}`,
                isOngoing: true,
                timeRemainingMs,
                totalDurationMinutes,
                elapsedMinutes,
                dateStr: todayStr,
              };
            }
            continue;
          }

          // 2. Is this class later TODAY?
          if (now.getTime() < startTodayUTC.getTime()) {
            upcomingCandidates.push({
              id: slot.id,
              classId: classRecord.id,
              className: classRecord.name,
              section: classRecord.section,
              subject: classRecord.subject,
              room: slot.room,
              dayOfWeek: slot.dayOfWeek,
              dayName: DAY_SHORT[slot.dayOfWeek],
              startTime: startTodayUTC,
              endTime: endTodayUTC,
              timeString: `${formatTimeOnly(slot.startTime)} - ${formatTimeOnly(slot.endTime)}`,
              isOngoing: false,
              dateStr: todayStr,
            });
            continue;
          }

          // 3. Class has already passed for today; next occurrence is next week
          const nextWeekStartUTC = new Date(startTodayUTC.getTime() + 7 * DAY_IN_MS);
          const nextWeekEndUTC = new Date(endTodayUTC.getTime() + 7 * DAY_IN_MS);
          const nextWeekDateStr = new Date(nextWeekStartUTC.getTime() + istOffset).toISOString().split("T")[0];
          upcomingCandidates.push({
            id: slot.id,
            classId: classRecord.id,
            className: classRecord.name,
            section: classRecord.section,
            subject: classRecord.subject,
            room: slot.room,
            dayOfWeek: slot.dayOfWeek,
            dayName: DAY_SHORT[slot.dayOfWeek],
            startTime: nextWeekStartUTC,
            endTime: nextWeekEndUTC,
            timeString: `${formatTimeOnly(slot.startTime)} - ${formatTimeOnly(slot.endTime)}`,
            isOngoing: false,
            dateStr: nextWeekDateStr,
          });
        } else {
          // Slot is on a different day of the week
          const daysUntil = (slot.dayOfWeek - currentDayOfWeek + 7) % 7;
          const nextStartUTC = new Date(startOfTodayISTinUTC + (daysUntil * 24 * 60 + startMinutes) * 60 * 1000);
          const nextEndUTC = new Date(startOfTodayISTinUTC + (daysUntil * 24 * 60 + endMinutes) * 60 * 1000);
          const nextDateStr = new Date(nextStartUTC.getTime() + istOffset).toISOString().split("T")[0];

          upcomingCandidates.push({
            id: slot.id,
            classId: classRecord.id,
            className: classRecord.name,
            section: classRecord.section,
            subject: classRecord.subject,
            room: slot.room,
            dayOfWeek: slot.dayOfWeek,
            dayName: DAY_SHORT[slot.dayOfWeek],
            startTime: nextStartUTC,
            endTime: nextEndUTC,
            timeString: `${formatTimeOnly(slot.startTime)} - ${formatTimeOnly(slot.endTime)}`,
            isOngoing: false,
            dateStr: nextDateStr,
          });
        }
      }
    }

    // Sort upcoming candidates by start time
    upcomingCandidates.sort((a, b) => a.startTime.getTime() - b.startTime.getTime());
    const topUpcoming = upcomingCandidates.slice(0, 5);

    // Decorate ongoing class with cancellations and room overrides
    let finalOngoing = null;
    if (ongoingCandidate) {
      const cancellation = await getCancellation(ongoingCandidate.classId, ongoingCandidate.dateStr);
      const roomOverride = await getRoomOverride(ongoingCandidate.classId, ongoingCandidate.dateStr);

      finalOngoing = {
        ...ongoingCandidate,
        startTime: ongoingCandidate.startTime.toISOString(),
        endTime: ongoingCandidate.endTime.toISOString(),
        room: roomOverride ? roomOverride.room : ongoingCandidate.room,
        originalRoom: ongoingCandidate.room,
        isRoomOverridden: !!roomOverride,
        roomOverriddenBy: roomOverride?.teacherName || null,
        isCancelled: !!cancellation,
        cancelReason: cancellation?.reason || null,
        cancelledBy: cancellation?.teacherName || null,
      };
    }

    // Decorate upcoming classes with cancellations and room overrides
    const finalUpcoming = await Promise.all(
      topUpcoming.map(async (item) => {
        const cancellation = await getCancellation(item.classId, item.dateStr);
        const roomOverride = await getRoomOverride(item.classId, item.dateStr);
        return {
          ...item,
          startTime: item.startTime.toISOString(),
          endTime: item.endTime.toISOString(),
          room: roomOverride ? roomOverride.room : item.room,
          originalRoom: item.room,
          isRoomOverridden: !!roomOverride,
          roomOverriddenBy: roomOverride?.teacherName || null,
          isCancelled: !!cancellation,
          cancelReason: cancellation?.reason || null,
          cancelledBy: cancellation?.teacherName || null,
        };
      })
    );

    return NextResponse.json({
      ongoingClass: finalOngoing,
      upcomingClasses: finalUpcoming,
    });
  } catch (error) {
    console.error("Get upcoming classes error:", error);
    return NextResponse.json(
      { error: "Failed to load upcoming classes" },
      { status: 500 }
    );
  }
}
