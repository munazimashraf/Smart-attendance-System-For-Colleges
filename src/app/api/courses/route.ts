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

    // Permanently purge any rogue "MCA 3rd Sem" duplicate classes if they exist in DB
    try {
      const rogueMca3 = await prisma.class.findMany({
        where: { name: "MCA 3rd Sem" },
        select: { id: true },
      });
      if (rogueMca3.length > 0) {
        const ids = rogueMca3.map((c) => c.id);
        await prisma.$transaction([
          prisma.attendanceSession.deleteMany({ where: { classId: { in: ids } } }),
          prisma.attendance.deleteMany({ where: { classId: { in: ids } } }),
          prisma.timetable.deleteMany({ where: { classId: { in: ids } } }),
          prisma.studentClass.deleteMany({ where: { classId: { in: ids } } }),
          prisma.class.deleteMany({ where: { id: { in: ids } } }),
        ]);
      }
    } catch (_cleanErr) {}

    const classes = await prisma.class.findMany({
      where: {
        name: { not: "MCA 3rd Sem" },
      },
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

// Create a new course / subject with optional initial teacher and timetable slots
export async function POST(request: NextRequest) {
  try {
    const session = await auth() as { user?: { role?: string; id?: string; department?: string } } | null;
    const userRole = session?.user?.role;
    if (userRole !== "ADMIN" && userRole !== "HOD") {
      return NextResponse.json({ error: "Only admins and HODs can create courses and subjects" }, { status: 403 });
    }

    const body = await request.json();
    const {
      courseName,
      subject,
      section = "A",
      semester = 1,
      department,
      teacherId,
      slots = [],
    } = body;

    if (!courseName || !courseName.trim()) {
      return NextResponse.json({ error: "Course name is required (e.g. MCA / MIT)" }, { status: 400 });
    }
    if (!subject || !subject.trim()) {
      return NextResponse.json({ error: "Subject name is required (e.g. DBMS, Operating Systems)" }, { status: 400 });
    }

    // Default teacher fallback to admin session user if no teacher was assigned yet
    let assignedTeacherId = session?.user?.id;
    if (teacherId && typeof teacherId === "string" && teacherId.trim()) {
      const teacherExists = await prisma.user.findFirst({
        where: { id: teacherId.trim(), role: "TEACHER" },
      });
      if (teacherExists) {
        assignedTeacherId = teacherExists.id;
      }
    }

    if (!assignedTeacherId) {
      return NextResponse.json({ error: "User session invalid" }, { status: 401 });
    }

    const dept = department || session?.user?.department || "Computer Science";

    // Build slots array or use a default slot if empty
    const slotList = Array.isArray(slots) && slots.length > 0
      ? slots
      : [{ dayOfWeek: 1, startTime: "10:00", endTime: "11:00", room: "Room 101" }];

    const timetableData = slotList.map((s: any) => ({
      dayOfWeek: Number(s.dayOfWeek ?? 1),
      startTime: timeOnly(s.startTime || "10:00"),
      endTime: timeOnly(s.endTime || "11:00"),
      room: s.room ? String(s.room).trim() : null,
    }));

    const newClass = await prisma.$transaction(async (tx) => {
      const created = await tx.class.create({
        data: {
          name: courseName.trim(),
          subject: subject.trim(),
          section: section.trim() || "A",
          department: dept,
          semester: Number(semester) || 1,
          teacherId: assignedTeacherId,
        },
      });

      await tx.timetable.createMany({
        data: timetableData.map((slot: any) => ({
          classId: created.id,
          teacherId: assignedTeacherId,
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

// Assign / Change teacher and/or timetable slots for a specific subject
export async function PUT(request: NextRequest) {
  try {
    const session = await auth() as { user?: { role?: string; id?: string } } | null;
    const userRole = session?.user?.role;
    if (userRole !== "ADMIN" && userRole !== "HOD") {
      return NextResponse.json({ error: "Only admins and HODs can modify course subjects" }, { status: 403 });
    }

    const { classId, teacherId, slots } = await request.json();

    if (!classId) {
      return NextResponse.json({ error: "classId is required" }, { status: 400 });
    }

    const existingClass = await prisma.class.findUnique({
      where: { id: classId },
      include: { timetableEntries: true },
    });

    if (!existingClass) {
      return NextResponse.json({ error: "Class/Subject not found" }, { status: 404 });
    }

    let activeTeacherId = existingClass.teacherId;
    let teacherUpdated = false;

    if (teacherId === "" || teacherId === null || teacherId === "UNASSIGN") {
      // Admin requested to remove/unassign the teacher
      const sessionUserId = (session?.user as any)?.id;
      const fallbackAdmin =
        (sessionUserId ? await prisma.user.findUnique({ where: { id: sessionUserId } }) : null) ||
        (await prisma.user.findFirst({ where: { role: { in: ["ADMIN", "HOD"] } } }));
      activeTeacherId = fallbackAdmin?.id || existingClass.teacherId;
      teacherUpdated = true;
    } else if (teacherId) {
      const teacher = await prisma.user.findUnique({
        where: { id: teacherId },
        select: { id: true, firstName: true, lastName: true, role: true },
      });

      if (!teacher || teacher.role !== "TEACHER") {
        return NextResponse.json({ error: "Selected user is not a valid teacher" }, { status: 400 });
      }
      activeTeacherId = teacher.id;
      teacherUpdated = true;
    }

    await prisma.$transaction(async (tx) => {
      // 1. Update teacher if specified or unassigned
      if (teacherUpdated) {
        await tx.class.update({
          where: { id: classId },
          data: { teacherId: activeTeacherId },
        });
      }

      // 2. If slots array is provided, replace timetable entries
      if (Array.isArray(slots) && slots.length > 0) {
        await tx.timetable.deleteMany({ where: { classId } });

        const timetableData = slots.map((s: any) => ({
          classId,
          teacherId: activeTeacherId,
          dayOfWeek: Number(s.dayOfWeek ?? 1),
          startTime: timeOnly(s.startTime || "10:00"),
          endTime: timeOnly(s.endTime || "11:00"),
          room: s.room ? String(s.room).trim() : null,
        }));

        await tx.timetable.createMany({
          data: timetableData,
        });
      } else if (teacherUpdated) {
        // Just update teacherId on existing timetable entries
        await tx.timetable.updateMany({
          where: { classId },
          data: { teacherId: activeTeacherId },
        });
      }
    });

    return NextResponse.json({
      success: true,
      message: `Course subject updated successfully!`,
    });
  } catch (error: any) {
    console.error("Assign teacher / update slots error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to update subject" },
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

// Rename an existing Course
export async function PATCH(request: NextRequest) {
  try {
    const session = (await auth()) as { user?: { role?: string } } | null;
    const userRole = session?.user?.role;
    if (userRole !== "ADMIN" && userRole !== "HOD") {
      return NextResponse.json(
        { error: "Only admins and HODs can rename courses" },
        { status: 403 }
      );
    }

    const { oldCourseName, newCourseName } = await request.json();

    if (!oldCourseName || !newCourseName) {
      return NextResponse.json(
        { error: "Both oldCourseName and newCourseName are required" },
        { status: 400 }
      );
    }

    const trimmedOld = String(oldCourseName).trim();
    const trimmedNew = String(newCourseName).trim();

    if (!trimmedNew) {
      return NextResponse.json(
        { error: "New course name cannot be blank" },
        { status: 400 }
      );
    }

    if (trimmedOld.toLowerCase() === trimmedNew.toLowerCase()) {
      return NextResponse.json({
        success: true,
        message: "Course name is already set to this name",
        courseName: trimmedNew,
      });
    }

    // Check if course exists
    const matchingClasses = await prisma.class.findMany({
      where: { name: trimmedOld },
      select: { id: true },
    });

    if (matchingClasses.length === 0) {
      return NextResponse.json(
        { error: `Course "${trimmedOld}" not found` },
        { status: 404 }
      );
    }

    // Update Class entities and Question entities
    await prisma.$transaction(async (tx) => {
      await tx.class.updateMany({
        where: { name: trimmedOld },
        data: { name: trimmedNew },
      });

      try {
        await tx.question.updateMany({
          where: { courseName: trimmedOld },
          data: { courseName: trimmedNew },
        });
      } catch (_qe) {}
    });

    return NextResponse.json({
      success: true,
      oldCourseName: trimmedOld,
      newCourseName: trimmedNew,
      updatedClasses: matchingClasses.length,
      message: `Course successfully renamed to "${trimmedNew}"!`,
    });
  } catch (error: any) {
    console.error("Rename course error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to rename course" },
      { status: 500 }
    );
  }
}
