import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { getCanonicalCourse } from "@/lib/sync-timetable";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const session = await auth() as { user?: { role?: string; id?: string } } | null;
    const role = session?.user?.role;
    if (role !== "ADMIN" && role !== "HOD") {
      return NextResponse.json({ error: "Only administrators and HODs can enroll students" }, { status: 403 });
    }

    const { studentId, classId, classIds, courseName, semester } = await request.json();

    if (!studentId) {
      return NextResponse.json(
        { error: "studentId is required" },
        { status: 400 }
      );
    }

    let targetClassIds: string[] = [];

    if (Array.isArray(classIds) && classIds.length > 0) {
      // Direct class IDs specified (e.g. specific subjects chosen by user)
      targetClassIds = classIds;
    } else if (classId) {
      targetClassIds = [classId];
    } else if (courseName) {
      const targetProg = getCanonicalCourse(courseName);
      const targetSem = semester ? Number(semester) : null;

      const allClasses = await prisma.class.findMany({
        select: { id: true, name: true, semester: true },
      });

      targetClassIds = allClasses
        .filter((c) => {
          if (getCanonicalCourse(c.name) !== targetProg) return false;
          if (targetSem !== null && c.semester !== targetSem) return false;
          return true;
        })
        .map((c) => c.id);
    }

    if (targetClassIds.length === 0) {
      return NextResponse.json(
        { error: "No matching classes found for this course and semester" },
        { status: 404 }
      );
    }

    const results = await Promise.all(
      targetClassIds.map((cId) =>
        prisma.studentClass.upsert({
          where: {
            studentId_classId: {
              studentId,
              classId: cId,
            },
          },
          update: {},
          create: {
            studentId,
            classId: cId,
          },
        })
      )
    );

    return NextResponse.json({
      success: true,
      enrolledCount: results.length,
      classIds: targetClassIds,
    }, { status: 201 });
  } catch (error: any) {
    console.error("Enroll student error:", error);
    return NextResponse.json(
      { error: error?.message || "Internal server error" },
      { status: 500 }
    );
  }
}
