import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { syncStudentCourseEnrollments } from "@/lib/sync-timetable";

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    const role = (session?.user as any)?.role;

    if (role !== "ADMIN" && role !== "HOD") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { id } = await params;
    let body: any = {};
    try {
      body = await request.json();
    } catch {
      // Body optional
    }

    const user = await prisma.user.findUnique({
      where: { id },
    });

    if (!user) {
      return NextResponse.json({ error: "Student not found" }, { status: 404 });
    }

    const courseToEnroll = body.courseName || user.subject || "MCA";

    // Activate the student user account
    await prisma.user.update({
      where: { id },
      data: {
        isActive: true,
        subject: courseToEnroll,
      },
    });

    // Synchronize enrollments matching course and semester
    await syncStudentCourseEnrollments(id);

    const enrolledCount = await prisma.studentClass.count({
      where: { studentId: id },
    });

    return NextResponse.json({
      success: true,
      message: `Student confirmed and enrolled in ${enrolledCount} subjects!`,
      enrolledCount,
    });
  } catch (error) {
    console.error("Approve student error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
