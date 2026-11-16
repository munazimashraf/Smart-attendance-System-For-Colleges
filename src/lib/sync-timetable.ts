import prisma from "@/lib/prisma";
import bcrypt from "bcrypt";
import { timeOnly } from "@/lib/timetable";
import {
  MCA_SEM3_TIMETABLE,
  MIT_SEM3_TIMETABLE,
  FYUGP_SEM3_TIMETABLE,
  FYUGP_SEM5_TIMETABLE,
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

  // Teachers (from MCA Sem 3 & FYUGP Sem 5)
  { firstName: "Dr. Naira", lastName: "Shah", email: "naira.shah@iust.ac.in", department: "Computer Science", subject: "Analysis and Design of Algorithms" },
  { firstName: "Prof. Rumaan", lastName: "Bashir", email: "rumaan.bashir@iust.ac.in", department: "Computer Science", subject: "Data Communication & Networks" },
  { firstName: "Dr. Nawaz Ali", lastName: "Lone", email: "nawaz.lone@iust.ac.in", department: "Computer Science", subject: "Machine Learning" },
  { firstName: "Dr. Shimu", lastName: "Firdoos", email: "shimu.firdoos@iust.ac.in", department: "Computer Science", subject: "Natural Language Processing" },
  { firstName: "Dr. Najmu", lastName: "Nissa", email: "najmu.nissa@iust.ac.in", department: "Computer Science", subject: "Data Analytics" },
  { firstName: "Dr. Syed Mohsin", lastName: "Saif", email: "mohsin.saif@iust.ac.in", department: "Computer Science", subject: "Computer Networks" },
  { firstName: "Faculty", lastName: "from CAI", email: "cai.faculty@iust.ac.in", department: "Computer Science", subject: "Deep Learning" },

  // Teachers (from FYUGP Sem 3)
  { firstName: "Prof. Javaid Iqbal", lastName: "Bhat", email: "javaid.bhat@iust.ac.in", department: "Computer Science", subject: "Data Structures" },
  { firstName: "Dr. Tabasum", lastName: "Majeed", email: "tabasum.majeed@iust.ac.in", department: "Computer Science", subject: "Principles of AI" },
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
  teacherMap: Map<string, string>,
  targetCourseName?: string
) {
  const courseName = targetCourseName || timetable.courseName;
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
        semester,
        subject,
        ...(targetCourseName
          ? {
              OR: [
                { name: targetCourseName },
                { name: timetable.courseName },
                { name: "MCA 3rd Sem" },
                { name: "MCA" },
              ],
            }
          : {
              OR: [
                { name: courseName },
                { name: "MCA 3rd Sem" },
                { name: "MCA" },
              ],
            }),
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
    } else {
      const updateData: any = {};
      if (cls.teacherId !== teacherId) updateData.teacherId = teacherId;
      if (targetCourseName && cls.name !== targetCourseName) updateData.name = targetCourseName;
      if (Object.keys(updateData).length > 0) {
        cls = await prisma.class.update({
          where: { id: cls.id },
          data: updateData,
        });
      }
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

  // If specific timetable defines periods, use them directly
  if (timetable.periods && Array.isArray(timetable.periods)) {
    for (const p of timetable.periods) {
      if (p.startTime && p.endTime) {
        periodTimes[String(p.period)] = { start: p.startTime, end: p.endTime };
      }
    }
  }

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

  // Sync MCA (Autumn 2026 Official)
  const resSem3 = await syncSingleCourseTimetable(MCA_SEM3_TIMETABLE, teacherMap, "MCA");

  // Sync MIT (Autumn 2026 Official)
  const resMit3 = await syncSingleCourseTimetable(MIT_SEM3_TIMETABLE, teacherMap, "MIT");

  // Sync FYUGP (Autumn 2026 Official Sem 3)
  const resFyugp3 = await syncSingleCourseTimetable(FYUGP_SEM3_TIMETABLE, teacherMap, "FYUGP");

  // Sync FYUGP (Autumn 2026 Official Sem 5)
  const resFyugp5 = await syncSingleCourseTimetable(FYUGP_SEM5_TIMETABLE, teacherMap, "FYUGP");

  // Sync MCA (Semester 1st)
  const resSem1 = await syncSingleCourseTimetable(MCA_SEM1_TIMETABLE, teacherMap, "MCA");

  return {
    mcaSem3: resSem3,
    mitSem3: resMit3,
    fyugpSem3: resFyugp3,
    fyugpSem5: resFyugp5,
    mcaSem1: resSem1,
    totalClasses: resSem3.classesCount + resMit3.classesCount + resFyugp3.classesCount + resFyugp5.classesCount + resSem1.classesCount,
    totalSlots: resSem3.slotsCount + resMit3.slotsCount + resFyugp3.slotsCount + resFyugp5.slotsCount + resSem1.slotsCount,
  };
}

// Allot timetable slots directly to a given course
export async function allotTimetableToCourse(targetCourseName: string) {
  const teacherMap = await ensureAllTeachersExist();

  const upper = targetCourseName.toUpperCase();
  let timetable = MCA_SEM3_TIMETABLE;

  if (upper.includes("FYUGP")) {
    if (upper.includes("3") || upper.includes("THIRD")) {
      timetable = FYUGP_SEM3_TIMETABLE;
    } else {
      timetable = FYUGP_SEM5_TIMETABLE;
    }
  } else if (upper.includes("MIT") && (upper.includes("3") || upper.includes("THIRD"))) {
    timetable = MIT_SEM3_TIMETABLE;
  } else if (upper.includes("1") || upper.includes("FIRST")) {
    timetable = MCA_SEM1_TIMETABLE;
  } else if (upper.includes("MCA") && (upper.includes("3") || upper.includes("THIRD"))) {
    timetable = MCA_SEM3_TIMETABLE;
  } else {
    // Check DB semester
    const sample = await prisma.class.findFirst({
      where: { name: targetCourseName },
      select: { semester: true },
    });
    if (sample?.semester === 3 && upper.includes("FYUGP")) {
      timetable = FYUGP_SEM3_TIMETABLE;
    } else if (sample?.semester === 5) {
      timetable = FYUGP_SEM5_TIMETABLE;
    } else if (sample?.semester === 1) {
      timetable = MCA_SEM1_TIMETABLE;
    } else if (upper.includes("MIT")) {
      timetable = MIT_SEM3_TIMETABLE;
    }
  }

  const res = await syncSingleCourseTimetable(timetable, teacherMap, targetCourseName);
  return {
    courseName: targetCourseName,
    ...res,
  };
}

export async function ensureMcaSem3ClassesInDatabase() {
  try {
    // 1. Check existing semester 3 classes for MCA
    const existingSem3 = await prisma.class.findMany({
      where: {
        semester: 3,
        name: "MCA",
      },
      select: { id: true, name: true, subject: true },
    });

    const existingCourseName = "MCA";

    // 2. Count existing timetable slots for these classes
    const existingClassIds = existingSem3.map((c) => c.id);
    let slotsCount = 0;
    if (existingClassIds.length > 0) {
      slotsCount = await prisma.timetable.count({
        where: {
          classId: { in: existingClassIds },
          isActive: true,
        },
      });
    }

    // If fewer than 8 subjects OR fewer than 15 timetable slots, allot them now
    if (existingSem3.length < 8 || slotsCount < 15) {
      const teacherMap = await ensureAllTeachersExist();
      await syncSingleCourseTimetable(MCA_SEM3_TIMETABLE, teacherMap, existingCourseName);
    }
  } catch (err) {
    console.warn("ensureMcaSem3ClassesInDatabase error:", err);
  }
}

export async function ensureMitSem3ClassesInDatabase() {
  try {
    // 1. Check existing semester 3 classes for MIT
    const existingMit = await prisma.class.findMany({
      where: {
        semester: 3,
        name: "MIT",
      },
      select: { id: true, name: true, subject: true },
    });

    const existingCourseName = "MIT";

    const existingClassIds = existingMit.map((c) => c.id);
    let slotsCount = 0;
    if (existingClassIds.length > 0) {
      slotsCount = await prisma.timetable.count({
        where: {
          classId: { in: existingClassIds },
          isActive: true,
        },
      });
    }

    // If fewer than 6 subjects OR fewer than 10 timetable slots, allot them now
    if (existingMit.length < 6 || slotsCount < 10) {
      const teacherMap = await ensureAllTeachersExist();
      await syncSingleCourseTimetable(MIT_SEM3_TIMETABLE, teacherMap, existingCourseName);
    }
  } catch (err) {
    console.warn("ensureMitSem3ClassesInDatabase error:", err);
  }
}

export async function ensureFyugpSem3ClassesInDatabase() {
  try {
    // 1. Check existing semester 3 classes for FYUGP
    const existingFyugp = await prisma.class.findMany({
      where: {
        semester: 3,
        name: "FYUGP",
      },
      select: { id: true, name: true, subject: true },
    });

    const existingCourseName = "FYUGP";

    const existingClassIds = existingFyugp.map((c) => c.id);
    let slotsCount = 0;
    if (existingClassIds.length > 0) {
      slotsCount = await prisma.timetable.count({
        where: {
          classId: { in: existingClassIds },
          isActive: true,
        },
      });
    }

    // If fewer than 4 subjects OR fewer than 10 timetable slots, allot them now
    if (existingFyugp.length < 4 || slotsCount < 10) {
      const teacherMap = await ensureAllTeachersExist();
      await syncSingleCourseTimetable(FYUGP_SEM3_TIMETABLE, teacherMap, existingCourseName);
    }
  } catch (err) {
    console.warn("ensureFyugpSem3ClassesInDatabase error:", err);
  }
}

export async function ensureFyugpSem5ClassesInDatabase() {
  try {
    // 1. Check existing semester 5 classes for FYUGP
    const existingFyugp = await prisma.class.findMany({
      where: {
        semester: 5,
        name: "FYUGP",
      },
      select: { id: true, name: true, subject: true },
    });

    const existingCourseName = "FYUGP";

    const existingClassIds = existingFyugp.map((c) => c.id);
    let slotsCount = 0;
    if (existingClassIds.length > 0) {
      slotsCount = await prisma.timetable.count({
        where: {
          classId: { in: existingClassIds },
          isActive: true,
        },
      });
    }

    // If fewer than 6 subjects OR fewer than 15 timetable slots, allot them now
    if (existingFyugp.length < 6 || slotsCount < 15) {
      const teacherMap = await ensureAllTeachersExist();
      await syncSingleCourseTimetable(FYUGP_SEM5_TIMETABLE, teacherMap, existingCourseName);
    }
  } catch (err) {
    console.warn("ensureFyugpSem5ClassesInDatabase error:", err);
  }
}

export async function ensureMcaSem1ClassesInDatabase() {
  try {
    const existingSem1 = await prisma.class.findMany({
      where: {
        semester: 1,
        OR: [
          { name: { contains: "MCA / MIT", mode: "insensitive" } },
          { name: { contains: "MCA/MIT", mode: "insensitive" } },
          { name: "MCA / MIT" },
        ],
      },
      select: { id: true, name: true, subject: true },
    });

    const existingCourseName = existingSem1.length > 0 ? existingSem1[0].name : "MCA / MIT";
    const existingClassIds = existingSem1.map((c) => c.id);
    let slotsCount = 0;
    if (existingClassIds.length > 0) {
      slotsCount = await prisma.timetable.count({
        where: {
          classId: { in: existingClassIds },
          isActive: true,
        },
      });
    }

    if (existingSem1.length < 5 || slotsCount < 10) {
      const teacherMap = await ensureAllTeachersExist();
      await syncSingleCourseTimetable(MCA_SEM1_TIMETABLE, teacherMap, existingCourseName);
    }
  } catch (err) {
    console.warn("ensureMcaSem1ClassesInDatabase error:", err);
  }
}

export async function ensureAllCoursesClassesInDatabase() {
  await Promise.allSettled([
    ensureMcaSem3ClassesInDatabase(),
    ensureMitSem3ClassesInDatabase(),
    ensureFyugpSem3ClassesInDatabase(),
    ensureFyugpSem5ClassesInDatabase(),
    ensureMcaSem1ClassesInDatabase(),
  ]);
}

// Canonical course extractor that strictly isolates FYUGP, MIT, MCA, and MCA / MIT
export function getCanonicalCourse(
  nameOrSubject: string | null | undefined
): "FYUGP" | "MIT" | "MCA" | "MCA / MIT" | string {
  if (!nameOrSubject) return "UNKNOWN";
  const upper = nameOrSubject.trim().toUpperCase();
  if (upper.includes("FYUGP")) return "FYUGP";
  if (upper.includes("MCA / MIT") || upper.includes("MCA/MIT") || (upper.includes("MCA") && upper.includes("MIT")))
    return "MCA / MIT";
  if (upper.includes("MIT")) return "MIT";
  if (upper.includes("MCA")) return "MCA";
  return nameOrSubject.trim();
}

// Automatically sync student course enrollments to teacher classes
// STRICT RULE: NEVER mix subjects across different courses or semesters.
export async function syncStudentCourseEnrollments(studentId?: string) {
  try {
    // Purge any accidental guest studentClass records
    await prisma.studentClass.deleteMany({
      where: {
        OR: [
          { student: { role: "GUEST" } },
          { student: { email: { startsWith: "guest_" } } },
        ],
      },
    }).catch(() => {});

    const whereClause: any = {
      role: "STUDENT",
      isActive: true,
      NOT: { email: { startsWith: "guest_" } },
    };
    if (studentId) {
      whereClause.id = studentId;
    }

    const students = await prisma.user.findMany({
      where: whereClause,
      select: {
        id: true,
        subject: true, // Holds course selection, e.g. "MCA", "MIT", "FYUGP", "MCA / MIT"
        semester: true,
        department: true,
        studentClasses: {
          select: {
            id: true,
            classId: true,
            class: {
              select: {
                id: true,
                name: true,
                semester: true,
                subject: true,
              },
            },
          },
        },
      },
    });

    if (students.length === 0) return { syncedStudentsCount: 0, enrollmentsCreatedCount: 0, purgedCount: 0 };

    const allClasses = await prisma.class.findMany({
      select: {
        id: true,
        name: true,
        semester: true,
        subject: true,
        department: true,
        teacherId: true,
      },
    });

    if (allClasses.length === 0) return { syncedStudentsCount: 0, enrollmentsCreatedCount: 0, purgedCount: 0 };

    let createdCount = 0;
    let purgedCount = 0;

    for (const student of students) {
      const studentProg = getCanonicalCourse(student.subject);
      const studentSem = student.semester || 1;

      // 1. PURGE INVALID ENROLLMENTS:
      // If a student is currently enrolled in any class that does NOT belong to their canonical course
      // OR does NOT belong to their exact semester, delete that enrollment immediately.
      for (const sc of student.studentClasses) {
        const cls = sc.class;
        const clsProg = getCanonicalCourse(cls.name);
        if (clsProg !== studentProg || cls.semester !== studentSem) {
          try {
            await prisma.studentClass.delete({
              where: { id: sc.id },
            });
            purgedCount++;
          } catch (_e) {}
        }
      }

      // Re-read valid enrolled classes that belong strictly to this student's program and semester
      const validEnrolledClasses = student.studentClasses.filter((sc) => {
        const cls = sc.class;
        return getCanonicalCourse(cls.name) === studentProg && cls.semester === studentSem;
      });

      // 2. PRESERVE SELECTIVE ENROLLMENTS:
      // If the student already has at least one valid subject enrolled for their course & semester,
      // respect that selection and DO NOT forcibly add any other subjects!
      // (E.g., if a student enrolled in FYUGP first semester selected only 1 subject, keep only that 1 subject).
      if (validEnrolledClasses.length > 0) {
        continue;
      }

      // 3. AUTO-ENROLL ONLY IF 0 VALID CLASSES:
      // If the student has ZERO valid enrollments (e.g. brand new user with no classes),
      // allot ONLY the classes matching both their canonical course AND their exact semester.
      const matchingClasses = allClasses.filter((c) => {
        return getCanonicalCourse(c.name) === studentProg && c.semester === studentSem;
      });

      for (const mc of matchingClasses) {
        try {
          await prisma.studentClass.upsert({
            where: {
              studentId_classId: {
                studentId: student.id,
                classId: mc.id,
              },
            },
            create: {
              studentId: student.id,
              classId: mc.id,
            },
            update: {},
          });
          createdCount++;
        } catch (_e) {}
      }
    }

    return {
      syncedStudentsCount: students.length,
      enrollmentsCreatedCount: createdCount,
      purgedCount,
    };
  } catch (err) {
    console.warn("syncStudentCourseEnrollments error:", err);
    return { syncedStudentsCount: 0, enrollmentsCreatedCount: 0, purgedCount: 0 };
  }
}
