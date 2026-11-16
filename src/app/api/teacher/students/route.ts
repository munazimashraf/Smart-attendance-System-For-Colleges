import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { syncStudentCourseEnrollments } from "@/lib/sync-timetable";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    const user = session?.user as any;

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = user.id;

    // Auto-sync students with classes matching their registered course
    try {
      await syncStudentCourseEnrollments();
    } catch (_syncErr) {}

    const { searchParams } = new URL(request.url);
    const filterClassId = searchParams.get("classId");

    // 1. Find classes assigned to this teacher
    const teacherClasses = await prisma.class.findMany({
      where: { teacherId: userId },
      select: {
        id: true,
        name: true,
        subject: true,
        section: true,
        department: true,
        semester: true,
      },
      orderBy: [{ name: "asc" }, { subject: "asc" }],
    });

    const classIds = filterClassId
      ? [filterClassId]
      : teacherClasses.map((c) => c.id);

    let studentRecords: any[] = [];

    if (classIds.length > 0) {
      // Find students enrolled in the teacher's classes
      const enrollments = await prisma.studentClass.findMany({
        where: {
          classId: { in: classIds },
          student: {
            isActive: true,
            role: "STUDENT",
            NOT: {
              email: { startsWith: "guest_" },
            },
          },
        },
        include: {
          student: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              registrationNumber: true,
              department: true,
              semester: true,
              avatar: true,
              phone: true,
              subject: true,
            },
          },
          class: {
            select: {
              id: true,
              name: true,
              subject: true,
              section: true,
              semester: true,
            },
          },
        },
        orderBy: [
          { student: { registrationNumber: "asc" } },
          { student: { firstName: "asc" } },
        ],
      });

      // Deduplicate students while collecting all classes they attend with this teacher
      const studentMap = new Map<string, any>();
      for (const e of enrollments) {
        if (!studentMap.has(e.student.id)) {
          studentMap.set(e.student.id, {
            id: e.student.id,
            name: `${e.student.firstName} ${e.student.lastName}`.trim(),
            firstName: e.student.firstName,
            lastName: e.student.lastName,
            email: e.student.email,
            rollNumber: e.student.registrationNumber || "Not Set",
            department: e.student.department,
            semester: e.student.semester,
            courseName: e.student.subject || e.class.name,
            avatar: e.student.avatar,
            phone: e.student.phone,
            classes: [e.class],
          });
        } else {
          studentMap.get(e.student.id).classes.push(e.class);
        }
      }

      studentRecords = Array.from(studentMap.values());
    } else {
      // If teacher has no specific classes explicitly assigned yet, show all active students in their department
      const teacherUser = await prisma.user.findUnique({
        where: { id: userId },
        select: { department: true },
      });

      const departmentStudents = await prisma.user.findMany({
        where: {
          role: "STUDENT",
          isActive: true,
          NOT: {
            email: { startsWith: "guest_" },
          },
          department: teacherUser?.department || "Computer Science",
        },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          registrationNumber: true,
          department: true,
          semester: true,
          avatar: true,
          phone: true,
          subject: true,
          studentClasses: {
            select: {
              class: {
                select: {
                  id: true,
                  name: true,
                  subject: true,
                  section: true,
                  semester: true,
                },
              },
            },
          },
        },
        orderBy: [{ registrationNumber: "asc" }, { firstName: "asc" }],
      });

      studentRecords = departmentStudents.map((s) => ({
        id: s.id,
        name: `${s.firstName} ${s.lastName}`.trim(),
        firstName: s.firstName,
        lastName: s.lastName,
        email: s.email,
        rollNumber: s.registrationNumber || "Not Set",
        department: s.department,
        semester: s.semester,
        courseName: s.subject || "Not Set",
        avatar: s.avatar,
        phone: s.phone,
        classes: s.studentClasses.map((sc) => sc.class),
      }));
    }

    return NextResponse.json({
      students: studentRecords,
      totalCount: studentRecords.length,
      classesTaughtCount: teacherClasses.length,
      classes: teacherClasses,
    });
  } catch (error: any) {
    console.error("Teacher students fetch error:", error);
    return NextResponse.json(
      { error: "Failed to fetch student list" },
      { status: 500 }
    );
  }
}

// POST endpoint to force sync student enrollments
export async function POST(_request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const result = await syncStudentCourseEnrollments();
    return NextResponse.json({
      success: true,
      message: `Student enrollments synced! (${result.enrollmentsCreatedCount} new class enrollments mapped across ${result.syncedStudentsCount} students)`,
      ...result,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: "Failed to sync enrollments", detail: error?.message },
      { status: 500 }
    );
  }
}
