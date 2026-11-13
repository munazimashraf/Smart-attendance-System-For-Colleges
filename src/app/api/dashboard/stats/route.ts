import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(_request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = (session.user as any).id;
    const userRole = (session.user as any).role;

    if (userRole === "ADMIN") {
      // Admin sees system-wide stats computed with fast database COUNTs
      const [totalUsers, totalClasses, totalAttendance, presentAttendance] = await Promise.all([
        prisma.user.count(),
        prisma.class.count(),
        prisma.attendance.count(),
        prisma.attendance.count({ where: { status: "PRESENT" } }),
      ]);

      const attendanceRate =
        totalAttendance > 0
          ? ((presentAttendance / totalAttendance) * 100).toFixed(1)
          : "0";

      return NextResponse.json({
        totalUsers,
        totalClasses,
        attendanceRate: `${attendanceRate}%`,
        securityAlerts: 0,
      });
    }

    if (userRole === "HOD") {
      // HOD sees department stats with fast database COUNTs
      const hod = await prisma.user.findUnique({
        where: { id: userId },
        select: { department: true },
      });

      const dept = hod?.department || "Computer Science";

      const [students, teachers, classes, totalAttendance, presentAttendance] = await Promise.all([
        prisma.user.count({
          where: { role: "STUDENT", department: dept },
        }),
        prisma.user.count({
          where: { role: "TEACHER", department: dept },
        }),
        prisma.class.count({
          where: { department: dept },
        }),
        prisma.attendance.count({
          where: { class: { department: dept } },
        }),
        prisma.attendance.count({
          where: { class: { department: dept }, status: "PRESENT" },
        }),
      ]);

      const attendanceRate =
        totalAttendance > 0
          ? ((presentAttendance / totalAttendance) * 100).toFixed(1)
          : "0";

      return NextResponse.json({
        totalStudents: students,
        totalTeachers: teachers,
        totalClasses: classes,
        attendanceRate: `${attendanceRate}%`,
      });
    }

    if (userRole === "TEACHER") {
      // 1. Find all classes assigned to this teacher
      const myClasses = await prisma.class.findMany({
        where: { teacherId: userId },
        select: {
          id: true,
          name: true,
          department: true,
        },
      });

      const classIds = myClasses.map((c) => c.id);

      // 2. Fetch unique distinct enrolled students
      let uniqueStudentCount = 0;
      if (classIds.length > 0) {
        const uniqueEnrollments = await prisma.studentClass.findMany({
          where: {
            classId: { in: classIds },
            student: { isActive: true },
          },
          select: { studentId: true },
          distinct: ["studentId"],
        });
        uniqueStudentCount = uniqueEnrollments.length;
      } else {
        const teacherUser = await prisma.user.findUnique({
          where: { id: userId },
          select: { department: true },
        });
        uniqueStudentCount = await prisma.user.count({
          where: {
            role: "STUDENT",
            isActive: true,
            department: teacherUser?.department || "Computer Science",
          },
        });
      }

      const [totalAttendance, presentAttendance, totalQuestions] = await Promise.all([
        classIds.length > 0
          ? prisma.attendance.count({
              where: { classId: { in: classIds } },
            })
          : 0,
        classIds.length > 0
          ? prisma.attendance.count({
              where: { classId: { in: classIds }, status: "PRESENT" },
            })
          : 0,
        prisma.question.count(),
      ]);

      const avgAttendance =
        totalAttendance > 0
          ? ((presentAttendance / totalAttendance) * 100).toFixed(0)
          : "0";

      return NextResponse.json({
        myClassesCount: myClasses.length,
        totalStudents: uniqueStudentCount,
        avgAttendance: `${avgAttendance}%`,
        questionCount: totalQuestions,
        pendingLeaves: 0,
      });
    }

    if (userRole === "STUDENT") {
      // Student sees personal stats with indexed lookups
      const [myClasses, attendanceRecords] = await Promise.all([
        prisma.studentClass.findMany({
          where: { studentId: userId },
          include: {
            class: {
              select: {
                id: true,
                name: true,
                subject: true,
                teacher: { select: { firstName: true, lastName: true } },
              },
            },
          },
        }),
        prisma.attendance.findMany({
          where: { studentId: userId },
          select: {
            classId: true,
            status: true,
          },
        }),
      ]);

      const classesWithAttendance = myClasses.map((sc) => {
        const classAttendance = attendanceRecords.filter(
          (a) => a.classId === sc.classId
        );
        const presentCount = classAttendance.filter(
          (a) => a.status === "PRESENT"
        ).length;
        const attendancePercent =
          classAttendance.length > 0
            ? Math.round((presentCount / classAttendance.length) * 100)
            : 0;

        return {
          id: sc.class.id,
          name: sc.class.name,
          subject: sc.class.subject,
          instructor: `${sc.class.teacher?.firstName} ${sc.class.teacher?.lastName}`,
          attendance: attendancePercent,
        };
      });

      const overallAttendance =
        attendanceRecords.length > 0
          ? (
              (attendanceRecords.filter((a) => a.status === "PRESENT").length /
                attendanceRecords.length) *
              100
            ).toFixed(0)
          : "0";

      return NextResponse.json({
        classes: classesWithAttendance,
        overallAttendance: `${overallAttendance}%`,
        classCount: myClasses.length,
      });
    }

    return NextResponse.json(
      { error: "Unknown role" },
      { status: 400 }
    );
  } catch (error) {
    console.error("Dashboard stats error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
