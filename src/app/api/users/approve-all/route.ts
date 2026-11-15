import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { syncStudentCourseEnrollments } from "@/lib/sync-timetable";

export const dynamic = "force-dynamic";

export async function POST(_request: NextRequest) {
  try {
    const session = await auth();
    const role = (session?.user as any)?.role;

    if (role !== "ADMIN" && role !== "HOD") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const pendingStudents = await prisma.user.findMany({
      where: {
        role: "STUDENT",
        isActive: false,
      },
    });

    if (pendingStudents.length === 0) {
      return NextResponse.json({ message: "No pending student requests to approve", count: 0 });
    }

    let approvedCount = 0;

    for (const student of pendingStudents) {
      await prisma.user.update({
        where: { id: student.id },
        data: { isActive: true },
      });

      await syncStudentCourseEnrollments(student.id);
      approvedCount++;
    }

    return NextResponse.json({
      success: true,
      message: `Successfully approved and enrolled ${approvedCount} students!`,
      approvedCount,
    });
  } catch (error: any) {
    console.error("Approve all error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
