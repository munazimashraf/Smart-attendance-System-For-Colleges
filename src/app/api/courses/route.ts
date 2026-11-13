import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { timeOnly } from "@/lib/timetable";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const classes = await prisma.class.findMany({
      include: {
        teacher: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            role: true,
          },
        },
        studentClasses: {
          select: {
            studentId: true,
          },
        },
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
      orderBy: [{ name: "asc" }, { semester: "asc" }, { subject: "asc" }],
    });

    // Group classes by course name
    const courseMap = new Map<string, any>();

    for (const cls of classes) {
      const courseName = cls.name;
      if (!courseMap.has(courseName)) {
        courseMap.set(courseName, {
          courseName,
          department: cls.department,
          subjects: [],
          allStudentIds: new Set<string>(),
        });
      }

      const isTeacherRole = cls.teacher && cls.teacher.role === "TEACHER";
      const teacherDisplayName = isTeacherRole
        ? `${cls.teacher.firstName} ${cls.teacher.lastName}`
        : "Unassigned";

      const course = courseMap.get(courseName);
      course.subjects.push({
        id: cls.id,
        subject: cls.subject,
        section: cls.section,
        semester: cls.semester,
        department: cls.department,
        teacher: teacherDisplayName,
        teacherId: isTeacherRole ? cls.teacherId : null,
        isAssigned: isTeacherRole,
        enrolledCount: cls.studentClasses.length,
        schedule: cls.timetableEntries,
        createdAt: cls.createdAt,
      });

      for (const sc of cls.studentClasses) {
        course.allStudentIds.add(sc.studentId);
      }
    }

    const courses = Array.from(courseMap.values()).map((c) => ({
      courseName: c.courseName,
      department: c.department,
      totalSubjects: c.subjects.length,
      totalStudents: c.allStudentIds.size,
      subjects: c.subjects,
    }));

    return NextResponse.json(courses);
  } catch (error: any) {
    console.error("Get courses error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to load courses" },
      { status: 500 }
    );
  }
}

// Create a new course / subject WITHOUT requiring a teacher
export async function POST(request: NextRequest) {
  try {
    const session = await auth() as { user?: { role?: string; id?: string; department?: string } } | null;
    const userRole = session?.user?.role;
    if (userRole !== "ADMIN" && userRole !== "HOD") {
      return NextResponse.json({ error: "Only admins and HODs can create courses and subjects" }, { status: 403 });
    }

    const body = await request.json();
    const { courseName, subject, section = "A", semester = 1, department } = body;

    if (!courseName || !courseName.trim()) {
      return NextResponse.json({ error: "Course name is required (e.g. MCA, B.Tech CSE)" }, { status: 400 });
    }
    if (!subject || !subject.trim()) {
      return NextResponse.json({ error: "Subject name is required (e.g. DBMS, Operating Systems)" }, { status: 400 });
    }

    // Default teacher to the current user (admin) so database FK is satisfied,
    // but the system marks it as Unassigned until admin explicitly assigns a real teacher.
    const defaultTeacherId = session?.user?.id;
    if (!defaultTeacherId) {
      return NextResponse.json({ error: "User session invalid" }, { status: 401 });
    }

    const dept = department || session?.user?.department || "CSE";

    // Standard default slot
    const slotList = [
      { dayOfWeek: 1, startTime: "10:00", endTime: "11:00", room: "Room 101" },
    ];

    const timetableData = slotList.map((s: any) => ({
      dayOfWeek: Number(s.dayOfWeek ?? 1),
      startTime: timeOnly(s.startTime || "10:00"),
      endTime: timeOnly(s.endTime || "11:00"),
      room: s.room || null,
    }));

    const newClass = await prisma.$transaction(async (tx) => {
      const created = await tx.class.create({
        data: {
          name: courseName.trim(),
          subject: subject.trim(),
          section: section.trim() || "A",
          department: dept,
          semester: Number(semester) || 1,
          teacherId: defaultTeacherId,
        },
      });

      await tx.timetable.createMany({
        data: timetableData.map((slot: any) => ({
          classId: created.id,
          teacherId: defaultTeacherId,
          dayOfWeek: slot.dayOfWeek,
          startTime: slot.startTime,
          endTime: slot.endTime,
          room: slot.room,
        })),
      });

      return created;
    });

    return NextResponse.json({
      success: true,
      class: newClass,
      message: `Subject "${subject}" added to Course "${courseName}" successfully!`,
    }, { status: 201 });
  } catch (error: any) {
    console.error("Create course/subject error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to create course or subject" },
      { status: 500 }
    );
  }
}

// Assign / Change teacher for a specific subject
export async function PUT(request: NextRequest) {
  try {
    const session = await auth() as { user?: { role?: string; id?: string } } | null;
    const userRole = session?.user?.role;
    if (userRole !== "ADMIN" && userRole !== "HOD") {
      return NextResponse.json({ error: "Only admins and HODs can assign teachers" }, { status: 403 });
    }

    const { classId, teacherId } = await request.json();

    if (!classId || !teacherId) {
      return NextResponse.json({ error: "classId and teacherId are required" }, { status: 400 });
    }

    const teacher = await prisma.user.findUnique({
      where: { id: teacherId },
      select: { id: true, firstName: true, lastName: true, role: true },
    });

    if (!teacher || teacher.role !== "TEACHER") {
      return NextResponse.json({ error: "Selected user is not a valid teacher" }, { status: 400 });
    }

    // Update class teacher and all timetable entries for this class
    await prisma.$transaction([
      prisma.class.update({
        where: { id: classId },
        data: { teacherId },
      }),
      prisma.timetable.updateMany({
        where: { classId },
        data: { teacherId },
      }),
    ]);

    return NextResponse.json({
      success: true,
      message: `Teacher ${teacher.firstName} ${teacher.lastName} assigned successfully!`,
    });
  } catch (error: any) {
    console.error("Assign teacher error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to assign teacher" },
      { status: 500 }
    );
  }
}

// Remove an entire course OR an individual subject
export async function DELETE(request: NextRequest) {
  try {
    const session = await auth() as { user?: { role?: string } } | null;
    const userRole = session?.user?.role;
    if (userRole !== "ADMIN" && userRole !== "HOD") {
      return NextResponse.json({ error: "Only admins and HODs can delete courses or subjects" }, { status: 403 });
    }

    const { courseName, classId } = await request.json();

    if (classId) {
      // Delete a single subject/class
      await prisma.$transaction([
        prisma.attendanceSession.deleteMany({ where: { classId } }),
        prisma.attendance.deleteMany({ where: { classId } }),
        prisma.timetable.deleteMany({ where: { classId } }),
        prisma.studentClass.deleteMany({ where: { classId } }),
        prisma.class.delete({ where: { id: classId } }),
      ]);

      return NextResponse.json({
        success: true,
        message: "Subject removed successfully",
      });
    }

    if (courseName) {
      // Delete all classes belonging to this course
      const classes = await prisma.class.findMany({
        where: { name: courseName.trim() },
        select: { id: true },
      });

      const classIds = classes.map((c) => c.id);

      if (classIds.length > 0) {
        await prisma.$transaction([
          prisma.attendanceSession.deleteMany({ where: { classId: { in: classIds } } }),
          prisma.attendance.deleteMany({ where: { classId: { in: classIds } } }),
          prisma.timetable.deleteMany({ where: { classId: { in: classIds } } }),
          prisma.studentClass.deleteMany({ where: { classId: { in: classIds } } }),
          prisma.class.deleteMany({ where: { id: { in: classIds } } }),
        ]);
      }

      return NextResponse.json({
        success: true,
        message: `Course "${courseName}" and all its subjects removed successfully`,
      });
    }

    return NextResponse.json({ error: "courseName or classId is required to delete" }, { status: 400 });
  } catch (error: any) {
    console.error("Delete course error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to delete course or subject" },
      { status: 500 }
    );
  }
}
