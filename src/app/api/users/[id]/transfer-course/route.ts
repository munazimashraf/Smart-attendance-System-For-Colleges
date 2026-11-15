import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { getCanonicalCourse } from "@/lib/sync-timetable";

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
    const { newCourseName, semester, department, classIds } = body;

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

    const targetProg = getCanonicalCourse(newCourseName.trim());
    const targetSemester = Number(semester) || student.semester || 1;

    // Find classes matching target course and target semester strictly
    const allClasses = await prisma.class.findMany({
      orderBy: [{ semester: "asc" }, { subject: "asc" }],
    });

    const newCourseClasses = allClasses.filter(
      (c) => getCanonicalCourse(c.name) === targetProg && c.semester === targetSemester
    );

    if (newCourseClasses.length === 0) {
      return NextResponse.json({
        error: `No classes/subjects found under course '${newCourseName}' for Semester ${targetSemester}. Please ensure the course subjects exist.`,
      }, { status: 400 });
    }

    let targetClassesToEnroll = newCourseClasses;
    if (Array.isArray(classIds) && classIds.length > 0) {
      targetClassesToEnroll = newCourseClasses.filter((c) => classIds.includes(c.id));
      if (targetClassesToEnroll.length === 0) {
        return NextResponse.json({
          error: `None of the selected subjects belong to ${newCourseName} Semester ${targetSemester}.`,
        }, { status: 400 });
      }
    }

    const targetDepartment = department?.trim() || newCourseClasses[0]?.department || student.department;

    // Use transaction to ensure complete transfer
    await prisma.$transaction(async (tx) => {
      // 1. Remove all old class enrollments for this student
      await tx.studentClass.deleteMany({
        where: { studentId: id },
      });

      // 2. Enroll only into the subjects of the new course for this specific semester
      for (const cls of targetClassesToEnroll) {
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
      message: `Successfully transferred ${student.firstName} ${student.lastName} to ${newCourseName} (Semester ${targetSemester}) with ${newCourseClasses.length} subjects!`,
      student: updatedUser,
      enrolledClasses: newCourseClasses,
    });
  } catch (error: any) {
    console.error("Course transfer error:", error);
    return NextResponse.json(
      { error: error?.message || "Internal server error" },
      { status: 500 }
    );
  }
}
