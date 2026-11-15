import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import {
  MCA_SEM3_TIMETABLE,
  ALL_COURSE_TIMETABLES,
} from "@/lib/timetable-data";
import { syncAllTimetablesToDatabase } from "@/lib/sync-timetable";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const courseId = searchParams.get("courseId") || "MCA_SEM3";

    const selectedSchedule =
      ALL_COURSE_TIMETABLES.find((c) => c.id === courseId) || MCA_SEM3_TIMETABLE;

    let dbEntries: any[] = [];
    try {
      dbEntries = await prisma.timetable.findMany({
        where: { isActive: true },
        include: {
          class: {
            select: { id: true, name: true, subject: true, section: true, semester: true },
          },
          teacher: {
            select: { id: true, firstName: true, lastName: true, email: true },
          },
        },
        orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
      });

      // Auto-sync once if database has no timetable entries yet
      if (dbEntries.length === 0) {
        await syncAllTimetablesToDatabase();
        dbEntries = await prisma.timetable.findMany({
          where: { isActive: true },
          include: {
            class: {
              select: { id: true, name: true, subject: true, section: true, semester: true },
            },
            teacher: {
              select: { id: true, firstName: true, lastName: true, email: true },
            },
          },
          orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
        });
      }
    } catch (dbErr) {
      console.error("Database timetable read error, using fallback schedule:", dbErr);
    }

    return NextResponse.json({
      activeCourseId: selectedSchedule.id,
      availableCourses: ALL_COURSE_TIMETABLES.map((c) => ({
        id: c.id,
        courseName: c.courseName,
        semester: c.semester,
        title: c.title,
        subtitle: c.subtitle,
      })),
      schedule: selectedSchedule,
      dbEntries,
    });
  } catch (error: any) {
    console.error("Timetable fetch error:", error);
    return NextResponse.json({
      activeCourseId: MCA_SEM3_TIMETABLE.id,
      availableCourses: ALL_COURSE_TIMETABLES.map((c) => ({
        id: c.id,
        courseName: c.courseName,
        semester: c.semester,
        title: c.title,
        subtitle: c.subtitle,
      })),
      schedule: MCA_SEM3_TIMETABLE,
      dbEntries: [],
    });
  }
}

// POST endpoint to sync official timetables to database classes and timetable slots
export async function POST(_request: NextRequest) {
  try {
    const session = await auth();
    const userRole = (session?.user as any)?.role;
    if (userRole !== "ADMIN" && userRole !== "HOD" && userRole !== "TEACHER") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const res = await syncAllTimetablesToDatabase();

    return NextResponse.json({
      success: true,
      message: `Official Timetables Synced! Assigned ${res.totalClasses} course subjects to teachers with ${res.totalSlots} weekly slots across MCA 3rd Sem and MCA / MIT (1st Sem).`,
      ...res,
    });
  } catch (error: any) {
    console.error("Timetable sync error:", error);
    return NextResponse.json(
      { error: "Failed to sync timetable", detail: error?.message },
      { status: 500 }
    );
  }
}
