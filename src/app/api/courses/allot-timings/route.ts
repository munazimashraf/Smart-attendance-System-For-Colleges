import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { allotTimetableToCourse, syncAllTimetablesToDatabase } from "@/lib/sync-timetable";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const session = (await auth()) as { user?: { role?: string } } | null;
    const userRole = session?.user?.role;
    if (userRole !== "ADMIN" && userRole !== "HOD" && userRole !== "TEACHER") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    let courseName: string | undefined;
    try {
      const body = await request.json();
      courseName = body.courseName;
    } catch (_e) {}

    if (courseName && courseName.trim()) {
      const result = await allotTimetableToCourse(courseName.trim());
      return NextResponse.json({
        success: true,
        message: `Official timetable timings successfully allotted to "${courseName}" (${result.slotsCount} weekly slots across ${result.classesCount} subjects)!`,
        ...result,
      });
    }

    // Default: sync all courses
    const allResult = await syncAllTimetablesToDatabase();
    return NextResponse.json({
      success: true,
      message: `Official timetable timings successfully allotted across all courses (${allResult.totalSlots} total weekly slots)!`,
      ...allResult,
    });
  } catch (error: any) {
    console.error("Allot timings error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to allot timetable timings" },
      { status: 500 }
    );
  }
}
