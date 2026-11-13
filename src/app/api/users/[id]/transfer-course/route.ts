import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    const role = (session?.user as any)?.role;

    if (role !== "ADMIN" && role !== "HOD") {
      return NextResponse.json({ error: "Forbidden: Only Admin or HOD can transfer student courses" }, { status: 403 });
    }

    const { id } = await params;
    const body = await request.json();
    const { newCourseName, semester, department } = body;

    if (!newCourseName || !newCourseName.trim()) {
      return NextResponse.json({ error: "New course name is required" }, { status: 400 });
    }

    const student = await prisma.user.findUnique({
      where: { id },
      include: {
        studentClasses: {
          include: {
            class: true,
          },
        },
      },
    });

    if (!student) {
      return NextResponse.json({ error: "Student not found" }, { status: 404 });
    }

    if (student.role !== "STUDENT") {
      return NextResponse.json({ error: "Only students can be assigned/transferred between courses" }, { status: 400 });
    }

    // Find all classes associated with newCourseName
    const newCourseClasses = await prisma.class.findMany({
      where: { name: newCourseName.trim() },
      orderBy: [{ semester: "asc" }, { subject: "asc" }],
    });

    if (newCourseClasses.length === 0) {
      return NextResponse.json({
        error: `No classes/subjects found under course '${newCourseName}'. Please ensure the course exists under Courses.`,
      }, { status: 400 });
    }

    // Determine target semester and department
    const targetSemester = Number(semester) || newCourseClasses[0]?.semester || student.semester || 1;
    const targetDepartment = department?.trim() || newCourseClasses[0]?.department || student.department;

    // Use transaction to ensure complete transfer
    await prisma.$transaction(async (tx) => {
      // 1. Remove all old class enrollments for this student
      await tx.studentClass.deleteMany({
        where: { studentId: id },
      });

      // 2. Enroll into all subjects of the new course
      for (const cls of newCourseClasses) {
        await tx.studentClass.create({
          data: {
            studentId: id,
            classId: cls.id,
          },
        });
      }

      // 3. Update the student's assigned course and semester
      await tx.user.update({
        where: { id },
        data: {
          subject: newCourseName.trim(),
          semester: targetSemester,
          department: targetDepartment,
        },
      });
    });

    // Fetch updated user with allotments
    const updatedUser = await prisma.user.findUnique({
      where: { id },
      include: {
        studentClasses: {
          include: {
            class: true,
          },
        },
      },
    });

    return NextResponse.json({
      success: true,
      message: `Successfully transferred ${student.firstName} ${student.lastName} to ${newCourseName.trim()}! Enrolled in ${newCourseClasses.length} subjects.`,
      user: updatedUser,
      enrolledCount: newCourseClasses.length,
      newCourseName: newCourseName.trim(),
    });
  } catch (error: any) {
    console.error("Transfer student course error:", error);
    return NextResponse.json({ error: error.message || "Failed to transfer student course" }, { status: 500 });
  }
}
