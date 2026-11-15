import prisma from "@/lib/prisma";
import bcrypt from "bcrypt";
import { timeOnly } from "@/lib/timetable";
import {
  MCA_SEM3_TIMETABLE,
  MCA_SEM1_TIMETABLE,
  CourseTimetable,
} from "@/lib/timetable-data";

// Comprehensive teachers list from both timetables
export const ALL_TEACHERS = [
  // Existing teachers (from MCA / MIT Sem 1)
  { firstName: "Dr. Farooq", lastName: "Ayoub", email: "farooq.ayoub@iust.ac.in", department: "Computer Science", subject: "Full Stack Development" },
  { firstName: "Dr. Shafia", lastName: "", email: "shafia@iust.ac.in", department: "Computer Science", subject: "Computer Organisation and Architecture" },
  { firstName: "Dr. Shabana N.", lastName: "Rasool", email: "shabana.rasool@iust.ac.in", department: "Computer Science", subject: "Programming Concepts in C/C++" },
  { firstName: "Dr. Umar", lastName: "Mir", email: "umar.mir@iust.ac.in", department: "Computer Science", subject: "Discrete Mathematics" },
  { firstName: "Dr. Mujtaba A.", lastName: "Qureshi", email: "mujtaba.qureshi@iust.ac.in", department: "Computer Science", subject: "Information and Communications Technology" },
  { firstName: "Dr. Yasir", lastName: "Rashid", email: "yasir.rashid@iust.ac.in", department: "Computer Science", subject: "Database Management System" },
  { firstName: "Faculty", lastName: "Mentor", email: "mentor@iust.ac.in", department: "Computer Science", subject: "Advisory" },

  // New teachers (from MCA Sem 3)
  { firstName: "Dr. Naira", lastName: "Shah", email: "naira.shah@iust.ac.in", department: "Computer Science", subject: "Analysis and Design of Algorithms" },
  { firstName: "Prof. Rumaan", lastName: "Bashir", email: "rumaan.bashir@iust.ac.in", department: "Computer Science", subject: "Data Communication & Networks" },
  { firstName: "Dr. Nawaz Ali", lastName: "Lone", email: "nawaz.lone@iust.ac.in", department: "Computer Science", subject: "Machine Learning" },
  { firstName: "Dr. Shimu", lastName: "Firdoos", email: "shimu.firdoos@iust.ac.in", department: "Computer Science", subject: "Natural Language Processing" },
  { firstName: "Dr. Najmu", lastName: "Nissa", email: "najmu.nissa@iust.ac.in", department: "Computer Science", subject: "Bioinformatics" },
  { firstName: "Dr. Syed Mohsin", lastName: "Saif", email: "mohsin.saif@iust.ac.in", department: "Computer Science", subject: "Computer Networks" },
];

export async function ensureAllTeachersExist(): Promise<Map<string, string>> {
  const defaultPassword = await bcrypt.hash("Demo@123", 10);
  const teacherMap = new Map<string, string>(); // Name / Email -> User ID

  for (const t of ALL_TEACHERS) {
    try {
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
            department: t.department,
            subject: t.subject,
            isActive: true,
          },
        });
      } else if (user.role !== "TEACHER") {
        user = await prisma.user.update({
          where: { id: user.id },
          data: { role: "TEACHER" },
        });
      }

      teacherMap.set(t.email.toLowerCase(), user.id);
      teacherMap.set(t.firstName.toLowerCase(), user.id);
      if (t.lastName) {
        teacherMap.set(`${t.firstName} ${t.lastName}`.toLowerCase(), user.id);
      }
    } catch (_err) {
      // In case of parallel inserts
    }
  }

  return teacherMap;
}

export function resolveTeacherId(teacherName: string | undefined, teacherMap: Map<string, string>): string {
  if (!teacherName) return teacherMap.values().next().value as string;
  const clean = teacherName.toLowerCase().replace(/^(dr\.?|prof\.?)\s+/i, "").trim();

  for (const [k, v] of teacherMap.entries()) {
    const cleanK = k.replace(/^(dr\.?|prof\.?)\s+/i, "").trim();
    if (clean.includes(cleanK) || cleanK.includes(clean)) return v;
  }
  return teacherMap.values().next().value as string;
}

export async function syncSingleCourseTimetable(
  timetable: CourseTimetable,
  teacherMap: Map<string, string>
) {
  const courseName = timetable.courseName;
  const semester = timetable.semester;
  const section = timetable.section || "A";
  const department = timetable.department || "Computer Science";

  // Collect unique subjects and assigned teachers
  const subjectTeacherMap = new Map<string, string>();

  for (const d of timetable.days) {
    for (const s of d.slots) {
      if (s.isLunch) continue;

      if (s.isSplit && s.splitOptions) {
        for (const opt of s.splitOptions) {
          if (!subjectTeacherMap.has(opt.subject)) {
            subjectTeacherMap.set(opt.subject, opt.teacher);
          }
        }
      } else if (s.subject && s.teacher) {
        if (!subjectTeacherMap.has(s.subject)) {
          subjectTeacherMap.set(s.subject, s.teacher);
        }
      }
    }
  }

  // Create or update Class entities
  const classMap = new Map<string, string>(); // Subject -> Class ID

  for (const [subject, teacherName] of subjectTeacherMap.entries()) {
    const teacherId = resolveTeacherId(teacherName, teacherMap);

    let cls = await prisma.class.findFirst({
      where: {
        name: courseName,
        semester,
        section,
        subject,
      },
    });

    if (!cls) {
      cls = await prisma.class.create({
        data: {
          name: courseName,
          semester,
          section,
          subject,
          department,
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

  // Clear existing timetable slots for this course's classes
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
    6: { start: "14:45", end: "15:35" },
    7: { start: "15:35", end: "16:25" },
    "1-2": { start: "09:40", end: "11:20" },
    "2-3": { start: "10:30", end: "12:10" },
    "6-7": { start: "14:45", end: "16:25" },
  };

  let createdSlotsCount = 0;

  for (const d of timetable.days) {
    for (const s of d.slots) {
      if (s.isLunch) continue;

      if (s.isSplit && s.splitOptions) {
        for (const opt of s.splitOptions) {
          const classId = classMap.get(opt.subject);
          if (!classId) continue;
          const teacherId = resolveTeacherId(opt.teacher, teacherMap);
          const times = periodTimes[String(s.period)] || { start: "15:35", end: "16:25" };

          try {
            await prisma.timetable.create({
              data: {
                classId,
                teacherId,
                dayOfWeek: d.dayOfWeek,
                startTime: timeOnly(times.start),
                endTime: timeOnly(times.end),
                room: opt.room || "R-24 AB-1",
                building: opt.room?.includes("Lab") ? "DoCS Lab" : "AB-1",
                isActive: true,
              },
            });
            createdSlotsCount++;
          } catch (_e) {}
        }
      } else if (s.subject && classMap.has(s.subject)) {
        const classId = classMap.get(s.subject)!;
        const teacherId = resolveTeacherId(s.teacher, teacherMap);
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
        } catch (_e) {}
      }
    }
  }

  return { classesCount: subjectTeacherMap.size, slotsCount: createdSlotsCount };
}

export async function syncAllTimetablesToDatabase() {
  const teacherMap = await ensureAllTeachersExist();

  // Sync MCA 3rd Sem (Autumn 2026 Official)
  const resSem3 = await syncSingleCourseTimetable(MCA_SEM3_TIMETABLE, teacherMap);

  // Sync MCA / MIT Semester 1st
  const resSem1 = await syncSingleCourseTimetable(MCA_SEM1_TIMETABLE, teacherMap);

  return {
    mcaSem3: resSem3,
    mcaSem1: resSem1,
    totalClasses: resSem3.classesCount + resSem1.classesCount,
    totalSlots: resSem3.slotsCount + resSem1.slotsCount,
  };
}

export async function ensureMcaSem3ClassesInDatabase() {
  try {
    // 1. Rename any previous classes with semester 3 to "MCA 3rd Sem"
    await prisma.class.updateMany({
      where: {
        OR: [
          { name: "MCA", semester: 3 },
          { name: "MCA (3rd Semester)" },
        ],
      },
      data: {
        name: "MCA 3rd Sem",
        semester: 3,
      },
    });
  } catch (_e) {}

  // 2. Count existing distinct subjects in "MCA 3rd Sem"
  const existingCount = await prisma.class.count({
    where: {
      name: "MCA 3rd Sem",
    },
  });

  if (existingCount < 9) {
    const teacherMap = await ensureAllTeachersExist();
    await syncSingleCourseTimetable(MCA_SEM3_TIMETABLE, teacherMap);
  }
}
