import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { timeOnly } from "@/lib/timetable";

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

      const course = courseMap.get(courseName);
      course.subjects.push({
        id: cls.id,
        subject: cls.subject,
        section: cls.section,
        semester: cls.semester,
        department: cls.department,
        teacher: cls.teacher ? `${cls.teacher.firstName} ${cls.teacher.lastName}` : "Unassigned",
        teacherId: cls.teacherId,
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

export async function POST(request: NextRequest) {
  try {
    const session = await auth() as { user?: { role?: string; id?: string; department?: string } } | null;
    const userRole = session?.user?.role;
    if (userRole !== "ADMIN" && userRole !== "HOD") {
      return NextResponse.json({ error: "Only admins and HODs can create courses and subjects" }, { status: 403 });
    }

    const body = await request.json();
    const { courseName, subject, section = "A", semester = 1, department, teacherId: providedTeacherId, slots } = body;

    if (!courseName || !courseName.trim()) {
      return NextResponse.json({ error: "Course name is required (e.g. MCA, B.Tech CSE)" }, { status: 400 });
    }
    if (!subject || !subject.trim()) {
      return NextResponse.json({ error: "Subject name is required (e.g. DBMS, Operating Systems)" }, { status: 400 });
    }

    // Determine teacherId: use provided, or first available teacher, or current admin
    let teacherId = providedTeacherId;
    if (!teacherId) {
      const anyTeacher = await prisma.user.findFirst({
        where: { role: "TEACHER" },
        select: { id: true },
      });
      teacherId = anyTeacher?.id || session?.user?.id;
    }

    if (!teacherId) {
      return NextResponse.json({ error: "A teacher must be assigned or created first" }, { status: 400 });
    }

    const dept = department || session?.user?.department || "CSE";

    // Prepare slots or use standard default slot
    const slotList = Array.isArray(slots) && slots.length > 0 ? slots : [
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
          teacherId,
        },
      });

      await tx.timetable.createMany({
        data: timetableData.map((slot: any) => ({
          classId: created.id,
          teacherId,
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
