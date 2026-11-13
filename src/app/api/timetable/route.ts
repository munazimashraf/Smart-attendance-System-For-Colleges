import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { timeOnly } from "@/lib/timetable";
import bcrypt from "bcrypt";

export const dynamic = "force-dynamic";

// Predefined official departmental schedule data from the uploaded timetable
export const OFFICIAL_TIMETABLE = {
  periods: [
    { period: 1, name: "Period 1", time: "9:40 AM - 10:30 AM", startTime: "09:40", endTime: "10:30" },
    { period: 2, name: "Period 2", time: "10:30 AM - 11:20 AM", startTime: "10:30", endTime: "11:20" },
    { period: 3, name: "Period 3", time: "11:20 AM - 12:10 PM", startTime: "11:20", endTime: "12:10" },
    { period: 4, name: "Period 4", time: "12:10 PM - 1:00 PM", startTime: "12:10", endTime: "13:00" },
    { period: "LUNCH", name: "Lunch Break", time: "1:00 PM - 1:55 PM", startTime: "13:00", endTime: "13:55", isLunch: true },
    { period: 5, name: "Period 5", time: "1:55 PM - 2:45 PM", startTime: "13:55", endTime: "14:45" },
    { period: "6-7", name: "Period 6 & 7 (LAB)", time: "2:45 PM - 4:25 PM", startTime: "14:45", endTime: "16:25", isLab: true },
  ],
  days: [
    {
      day: "Mon",
      dayName: "Monday",
      dayOfWeek: 1,
      slots: [
        { period: 1, subject: "Computer Organisation and Architecture", teacher: "Dr Shafia", room: "R-24 AB-1" },
        { period: 2, subject: "Programming Concepts in C/C++", teacher: "Dr Shabana N. Rasool", room: "R-24 AB-1" },
        { period: 3, subject: "Discrete Mathematics", teacher: "Dr. Umar Mir", room: "R-24 AB-1" },
        { period: 4, subject: "Information and Communications Technology", teacher: "Dr Mujtaba A Qureshi", room: "R-24 AB-1" },
        { period: "LUNCH", subject: "LUNCH", isLunch: true },
        { period: 5, subject: "Database Management System", teacher: "Dr Yasir Rashid", room: "DoCS Lab1" },
        { period: "6-7", subject: "Web Technologies (Lab)", teacher: "Dr Farooq Ayoub", room: "DoCS Lab1", isLab: true },
      ],
    },
    {
      day: "Tue",
      dayName: "Tuesday",
      dayOfWeek: 2,
      slots: [
        { period: 1, subject: "Database Management System", teacher: "Dr Yasir Rashid", room: "R-24 AB-1" },
        { period: 2, subject: "Advisory", teacher: "Mentor", room: "R-24 AB-1" },
        { period: 3, subject: "Web Technologies", teacher: "Dr Farooq Ayoub", room: "R-24 AB-1" },
        { period: 4, subject: "Information and Communications Technology", teacher: "Dr Mujtaba A Qureshi", room: "DoCS Lab1" },
        { period: "LUNCH", subject: "LUNCH", isLunch: true },
        { period: 5, subject: "Digital Electronics", teacher: "Dr Yasir Rashid", room: "DoCS Lab1" },
        { period: "6-7", subject: "Database Management System (Lab)", teacher: "Dr Yasir Rashid", room: "DoCS Lab1", isLab: true },
      ],
    },
    {
      day: "Wed",
      dayName: "Wednesday",
      dayOfWeek: 3,
      slots: [
        { period: 1, subject: "Digital Electronics", teacher: "Dr Yasir Rashid", room: "R-24 AB-1" },
        { period: 2, subject: "Discrete Mathematics", teacher: "Dr. Umar Mir", room: "R-24 AB-1" },
        { period: 3, subject: "Database Management System", teacher: "Dr Yasir Rashid", room: "R-24 AB-1" },
        { period: 4, subject: "Programming Concepts in C/C++", teacher: "Dr Shabana N. Rasool", room: "DoCS Lab1" },
        { period: "LUNCH", subject: "LUNCH", isLunch: true },
        { period: 5, subject: "Computer Organisation and Architecture", teacher: "Dr Shafia", room: "DoCS Lab1" },
        { period: "6-7", subject: "Programming Concepts in C/C++ (Lab)", teacher: "Dr Shabana N. Rasool", room: "DoCS Lab1", isLab: true },
      ],
    },
    {
      day: "Thu",
      dayName: "Thursday",
      dayOfWeek: 4,
      slots: [
        { period: 1, subject: "Discrete Mathematics", teacher: "Dr. Umar Mir", room: "R-24 AB-1" },
        { period: 2, subject: "Web Technologies", teacher: "Dr Farooq Ayoub", room: "R-24 AB-1" },
        { period: 3, subject: "Computer Organisation and Architecture", teacher: "Dr Shafia", room: "R-24 AB-1" },
        { period: 4, subject: "Advisory", teacher: "Mentor", room: "R-24 AB-1" },
        { period: "LUNCH", subject: "LUNCH", isLunch: true },
        { period: 5, subject: "LIBRARY", teacher: "Librarian", room: "Central Library" },
        { period: "6-7", subject: "Database Management System (Lab)", teacher: "Dr Yasir Rashid", room: "DoCS Lab1", isLab: true },
      ],
    },
    {
      day: "Fri",
      dayName: "Friday",
      dayOfWeek: 5,
      slots: [
        { period: 1, subject: "Computer Organisation and Architecture", teacher: "Dr Shafia", room: "R-24 AB-1" },
        { period: 2, subject: "Digital Electronics", teacher: "Dr Yasir Rashid", room: "R-24 AB-1" },
        { period: 3, subject: "Programming Concepts in C/C++", teacher: "Dr Shabana N. Rasool", room: "R-24 AB-1" },
        { period: 4, subject: "Discrete Mathematics", teacher: "Dr. Umar Mir", room: "DoCS Lab1" },
        { period: "LUNCH", subject: "LUNCH", isLunch: true },
        { period: 5, subject: "Computer Club", teacher: "Club Coordinator", room: "DoCS Lab1" },
        { period: "6-7", subject: "Programming Concepts in C/C++ (Lab)", teacher: "Dr Shabana N. Rasool", room: "DoCS Lab1", isLab: true },
      ],
    },
  ],
};

export async function syncOfficialTimetableToDatabase() {
  const defaultPassword = await bcrypt.hash("Demo@123", 10);
  const department = "Computer Science";
  const courseName = "MCA / MIT";
  const section = "A";
  const semester = 1;

  // Migrate any previous class names
  try {
    await prisma.class.updateMany({
      where: { name: "B.Tech CSE / MCA" },
      data: { name: "MCA / MIT" },
    });
  } catch (_e) {
    // Ignore migration error if table doesn't exist yet
  }

  // 1. Ensure all teachers from timetable exist in database
  const teachersList = [
    { firstName: "Dr. Shafia", lastName: "", email: "shafia@iust.ac.in" },
    { firstName: "Dr. Shabana N.", lastName: "Rasool", email: "shabana.rasool@iust.ac.in" },
    { firstName: "Dr. Umar", lastName: "Mir", email: "umar.mir@iust.ac.in" },
    { firstName: "Dr. Mujtaba A.", lastName: "Qureshi", email: "mujtaba.qureshi@iust.ac.in" },
    { firstName: "Dr. Yasir", lastName: "Rashid", email: "yasir.rashid@iust.ac.in" },
    { firstName: "Dr. Farooq", lastName: "Ayoub", email: "farooq.ayoub@iust.ac.in" },
    { firstName: "Faculty", lastName: "Mentor", email: "mentor@iust.ac.in" },
  ];

  const teacherMap = new Map<string, string>(); // Name -> User ID

  for (const t of teachersList) {
    let user = await prisma.user.findFirst({
      where: { email: t.email },
    });

    if (!user) {
      user = await prisma.user.create({
        data: {
          firstName: t.firstName,
          lastName: t.lastName,
          email: t.email,
          password: defaultPassword,
          role: "TEACHER",
          department,
          isActive: true,
        },
      });
    }

    teacherMap.set(t.firstName.toLowerCase(), user.id);
    if (t.lastName) {
      teacherMap.set(`${t.firstName} ${t.lastName}`.toLowerCase(), user.id);
    }
  }

  const getTeacherId = (name: string): string => {
    const clean = name.toLowerCase().trim();
    for (const [k, v] of teacherMap.entries()) {
      if (clean.includes(k) || k.includes(clean)) return v;
    }
    return teacherMap.values().next().value as string;
  };

  // 2. Ensure Classes exist for each unique subject
  const classMap = new Map<string, string>(); // Subject -> Class ID
  const uniqueSubjects = new Set<string>();

  for (const d of OFFICIAL_TIMETABLE.days) {
    for (const s of d.slots) {
      if (!s.isLunch && s.subject) {
        uniqueSubjects.add(s.subject);
      }
    }
  }

  for (const subject of uniqueSubjects) {
    let assignedTeacher = "Dr. Shafia";
    for (const d of OFFICIAL_TIMETABLE.days) {
      const slot = d.slots.find((sl) => sl.subject === subject && sl.teacher);
      if (slot?.teacher) {
        assignedTeacher = slot.teacher;
        break;
      }
    }

    const teacherId = getTeacherId(assignedTeacher);

    let cls = await prisma.class.findFirst({
      where: {
        name: courseName,
        section,
        subject,
        department,
      },
    });

    if (!cls) {
      cls = await prisma.class.create({
        data: {
          name: courseName,
          section,
          subject,
          department,
          semester,
          teacherId,
        },
      });
    } else if (cls.teacherId !== teacherId) {
      cls = await prisma.class.update({
        where: { id: cls.id },
        data: { teacherId },
      });
    }

    classMap.set(subject, cls.id);
  }

  // 3. Clear old timetable slots for this course and create the new official timetable slots
  const classIds = Array.from(classMap.values());
  await prisma.timetable.deleteMany({
    where: {
      classId: { in: classIds },
    },
  });

  const periodTimes: Record<string, { start: string; end: string }> = {
    1: { start: "09:40", end: "10:30" },
    2: { start: "10:30", end: "11:20" },
    3: { start: "11:20", end: "12:10" },
    4: { start: "12:10", end: "13:00" },
    5: { start: "13:55", end: "14:45" },
    "6-7": { start: "14:45", end: "16:25" },
  };

  let createdSlotsCount = 0;

  for (const d of OFFICIAL_TIMETABLE.days) {
    for (const s of d.slots) {
      if (s.isLunch || !s.subject || !classMap.has(s.subject)) continue;

      const classId = classMap.get(s.subject)!;
      const teacherId = s.teacher ? getTeacherId(s.teacher) : getTeacherId("Dr. Shafia");
      const times = periodTimes[String(s.period)] || { start: "09:40", end: "10:30" };

      try {
        await prisma.timetable.create({
          data: {
            classId,
            teacherId,
            dayOfWeek: d.dayOfWeek,
            startTime: timeOnly(times.start),
            endTime: timeOnly(times.end),
            room: s.room || "R-24 AB-1",
            building: s.room?.includes("Lab") ? "DoCS Lab" : "AB-1",
            isActive: true,
          },
        });
        createdSlotsCount++;
      } catch (_e) {
        // Skip slot collision if any
      }
    }
  }

  return { classesCount: uniqueSubjects.size, slotsCount: createdSlotsCount };
}

export async function GET() {
  try {
    let dbEntries: any[] = [];
    try {
      dbEntries = await prisma.timetable.findMany({
        where: { isActive: true },
        include: {
          class: {
            select: { id: true, name: true, subject: true, section: true, semester: true },
          },
          teacher: {
            select: { id: true, firstName: true, lastName: true, email: true },
          },
        },
        orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
      });

      // Auto-sync once if database has no timetable entries yet
      if (dbEntries.length === 0) {
        await syncOfficialTimetableToDatabase();
        dbEntries = await prisma.timetable.findMany({
          where: { isActive: true },
          include: {
            class: {
              select: { id: true, name: true, subject: true, section: true, semester: true },
            },
            teacher: {
              select: { id: true, firstName: true, lastName: true, email: true },
            },
          },
          orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
        });
      }
    } catch (dbErr) {
      console.error("Database timetable read error, using official fallback:", dbErr);
    }

    return NextResponse.json({
      schedule: OFFICIAL_TIMETABLE,
      dbEntries,
    });
  } catch (error: any) {
    console.error("Timetable fetch error:", error);
    return NextResponse.json({
      schedule: OFFICIAL_TIMETABLE,
      dbEntries: [],
    });
  }
}

// POST endpoint to sync this exact schedule to database classes and timetable slots
export async function POST(_request: NextRequest) {
  try {
    const session = await auth();
    const userRole = (session?.user as any)?.role;
    if (userRole !== "ADMIN" && userRole !== "HOD" && userRole !== "TEACHER") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const res = await syncOfficialTimetableToDatabase();

    return NextResponse.json({
      success: true,
      message: `Official Timetable synced! Created ${res.classesCount} classes and ${res.slotsCount} timetable slots with rooms (R-24 AB-1 & DoCS Lab1).`,
      ...res,
    });
  } catch (error: any) {
    console.error("Timetable sync error:", error);
    return NextResponse.json(
      { error: "Failed to sync timetable", detail: error?.message },
      { status: 500 }
    );
  }
}
