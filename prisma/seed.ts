import { PrismaClient } from "@prisma/client";
import bcrypt from "bcrypt";

const prisma = new PrismaClient();

// Helper for time-only string
function timeOnly(timeStr: string): Date {
  const [hours, minutes] = timeStr.split(":").map(Number);
  const date = new Date(1970, 0, 1, hours, minutes, 0, 0);
  return date;
}

const OFFICIAL_DAYS = [
  {
    day: "Mon",
    dayOfWeek: 1,
    slots: [
      { period: 1, subject: "Computer Organisation and Architecture", teacher: "Dr. Shafia", room: "R-24 AB-1" },
      { period: 2, subject: "Programming Concepts in C/C++", teacher: "Dr. Shabana N. Rasool", room: "R-24 AB-1" },
      { period: 3, subject: "Discrete Mathematics", teacher: "Dr. Umar Mir", room: "R-24 AB-1" },
      { period: 4, subject: "Information and Communications Technology", teacher: "Dr. Mujtaba A. Qureshi", room: "R-24 AB-1" },
      { period: 5, subject: "Database Management System", teacher: "Dr. Yasir Rashid", room: "DoCS Lab1" },
      { period: "6-7", subject: "Web Technologies (Lab)", teacher: "Dr. Farooq Ayoub", room: "DoCS Lab1" },
    ],
  },
  {
    day: "Tue",
    dayOfWeek: 2,
    slots: [
      { period: 1, subject: "Database Management System", teacher: "Dr. Yasir Rashid", room: "R-24 AB-1" },
      { period: 2, subject: "Advisory", teacher: "Faculty Mentor", room: "R-24 AB-1" },
      { period: 3, subject: "Web Technologies", teacher: "Dr. Farooq Ayoub", room: "R-24 AB-1" },
      { period: 4, subject: "Information and Communications Technology", teacher: "Dr. Mujtaba A. Qureshi", room: "DoCS Lab1" },
      { period: 5, subject: "Digital Electronics", teacher: "Dr. Yasir Rashid", room: "DoCS Lab1" },
      { period: "6-7", subject: "Database Management System (Lab)", teacher: "Dr. Yasir Rashid", room: "DoCS Lab1" },
    ],
  },
  {
    day: "Wed",
    dayOfWeek: 3,
    slots: [
      { period: 1, subject: "Digital Electronics", teacher: "Dr. Yasir Rashid", room: "R-24 AB-1" },
      { period: 2, subject: "Discrete Mathematics", teacher: "Dr. Umar Mir", room: "R-24 AB-1" },
      { period: 3, subject: "Database Management System", teacher: "Dr. Yasir Rashid", room: "R-24 AB-1" },
      { period: 4, subject: "Programming Concepts in C/C++", teacher: "Dr. Shabana N. Rasool", room: "DoCS Lab1" },
      { period: 5, subject: "Computer Organisation and Architecture", teacher: "Dr. Shafia", room: "DoCS Lab1" },
      { period: "6-7", subject: "Programming Concepts in C/C++ (Lab)", teacher: "Dr. Shabana N. Rasool", room: "DoCS Lab1" },
    ],
  },
  {
    day: "Thu",
    dayOfWeek: 4,
    slots: [
      { period: 1, subject: "Discrete Mathematics", teacher: "Dr. Umar Mir", room: "R-24 AB-1" },
      { period: 2, subject: "Web Technologies", teacher: "Dr. Farooq Ayoub", room: "R-24 AB-1" },
      { period: 3, subject: "Computer Organisation and Architecture", teacher: "Dr. Shafia", room: "R-24 AB-1" },
      { period: 4, subject: "Advisory", teacher: "Faculty Mentor", room: "R-24 AB-1" },
      { period: 5, subject: "LIBRARY", teacher: "Librarian", room: "Central Library" },
      { period: "6-7", subject: "Database Management System (Lab)", teacher: "Dr. Yasir Rashid", room: "DoCS Lab1" },
    ],
  },
  {
    day: "Fri",
    dayOfWeek: 5,
    slots: [
      { period: 1, subject: "Computer Organisation and Architecture", teacher: "Dr. Shafia", room: "R-24 AB-1" },
      { period: 2, subject: "Digital Electronics", teacher: "Dr. Yasir Rashid", room: "R-24 AB-1" },
      { period: 3, subject: "Programming Concepts in C/C++", teacher: "Dr. Shabana N. Rasool", room: "R-24 AB-1" },
      { period: 4, subject: "Discrete Mathematics", teacher: "Dr. Umar Mir", room: "DoCS Lab1" },
      { period: 5, subject: "Computer Club", teacher: "Club Coordinator", room: "DoCS Lab1" },
      { period: "6-7", subject: "Programming Concepts in C/C++ (Lab)", teacher: "Dr. Shabana N. Rasool", room: "DoCS Lab1" },
    ],
  },
];

const PERIOD_TIMES: Record<string, { start: string; end: string }> = {
  1: { start: "09:40", end: "10:30" },
  2: { start: "10:30", end: "11:20" },
  3: { start: "11:20", end: "12:10" },
  4: { start: "12:10", end: "13:00" },
  5: { start: "13:55", end: "14:45" },
  "6-7": { start: "14:45", end: "16:25" },
};

async function main() {
  console.log("🌱 Seeding official departmental database...");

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
    // Ignore migration error
  }

  // 1. Department
  await prisma.department_Info.upsert({
    where: { name: department },
    update: {},
    create: { name: department },
  });

  // 2. Administrators
  const admin = await prisma.user.upsert({
    where: { email: "admin@iust.ac.in" },
    update: { isActive: true },
    create: {
      email: "admin@iust.ac.in",
      password: defaultPassword,
      firstName: "Department",
      lastName: "Administrator",
      role: "ADMIN",
      department,
      isActive: true,
    },
  });

  // Also support demo login
  await prisma.user.upsert({
    where: { email: "admin@demo" },
    update: { isActive: true },
    create: {
      email: "admin@demo",
      password: defaultPassword,
      firstName: "Admin",
      lastName: "User",
      role: "ADMIN",
      department,
      isActive: true,
    },
  });

  await prisma.user.upsert({
    where: { email: "hod@iust.ac.in" },
    update: { isActive: true },
    create: {
      email: "hod@iust.ac.in",
      password: defaultPassword,
      firstName: "Head of",
      lastName: "Department",
      role: "HOD",
      department,
      isActive: true,
    },
  });

  // 3. Teachers from Official Timetable
  const teachersList = [
    // Sem 1 Teachers
    { firstName: "Dr. Shafia", lastName: "", email: "shafia@iust.ac.in" },
    { firstName: "Dr. Shabana N.", lastName: "Rasool", email: "shabana.rasool@iust.ac.in" },
    { firstName: "Dr. Umar", lastName: "Mir", email: "umar.mir@iust.ac.in" },
    { firstName: "Dr. Mujtaba A.", lastName: "Qureshi", email: "mujtaba.qureshi@iust.ac.in" },
    { firstName: "Dr. Yasir", lastName: "Rashid", email: "yasir.rashid@iust.ac.in" },
    { firstName: "Dr. Farooq", lastName: "Ayoub", email: "farooq.ayoub@iust.ac.in" },
    { firstName: "Faculty", lastName: "Mentor", email: "mentor@iust.ac.in" },

    // Sem 3 Teachers
    { firstName: "Dr. Naira", lastName: "Shah", email: "naira.shah@iust.ac.in" },
    { firstName: "Prof. Rumaan", lastName: "Bashir", email: "rumaan.bashir@iust.ac.in" },
    { firstName: "Dr. Nawaz Ali", lastName: "Lone", email: "nawaz.lone@iust.ac.in" },
    { firstName: "Dr. Shimu", lastName: "Firdoos", email: "shimu.firdoos@iust.ac.in" },
    { firstName: "Dr. Najmu", lastName: "Nissa", email: "najmu.nissa@iust.ac.in" },
    { firstName: "Dr. Syed Mohsin", lastName: "Saif", email: "mohsin.saif@iust.ac.in" },
  ];

  const teacherMap = new Map<string, string>();

  for (const t of teachersList) {
    const user = await prisma.user.upsert({
      where: { email: t.email },
      update: { isActive: true },
      create: {
        email: t.email,
        password: defaultPassword,
        firstName: t.firstName,
        lastName: t.lastName,
        role: "TEACHER",
        department,
        isActive: true,
      },
    });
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
    return admin.id;
  };

  // 4. Classes for all unique subjects in Official Timetable
  const classMap = new Map<string, string>();
  const uniqueSubjects = new Set<string>();

  for (const d of OFFICIAL_DAYS) {
    for (const s of d.slots) {
      if (s.subject) uniqueSubjects.add(s.subject);
    }
  }

  for (const subject of uniqueSubjects) {
    let assignedTeacher = "Dr. Shafia";
    for (const d of OFFICIAL_DAYS) {
      const slot = d.slots.find((sl) => sl.subject === subject);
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
    } else {
      await prisma.class.update({
        where: { id: cls.id },
        data: { teacherId },
      });
    }

    classMap.set(subject, cls.id);
  }

  // 5. Timetable Entries
  const classIds = Array.from(classMap.values());
  await prisma.timetable.deleteMany({
    where: { classId: { in: classIds } },
  });

  for (const d of OFFICIAL_DAYS) {
    for (const s of d.slots) {
      if (!s.subject || !classMap.has(s.subject)) continue;

      const classId = classMap.get(s.subject)!;
      const teacherId = s.teacher ? getTeacherId(s.teacher) : getTeacherId("Dr. Shafia");
      const times = PERIOD_TIMES[String(s.period)] || { start: "09:40", end: "10:30" };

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
      } catch (_e) {
        // Skip duplicate slots
      }
    }
  }

  // 5.5 Seed MCA 3rd Semester Course & 9 Subjects
  const SEM3_SUBJECTS = [
    { subject: "Full Stack Development", teacher: "Dr. Farooq Ayoub" },
    { subject: "Open Source Technologies", teacher: "Dr. Naira Shah" },
    { subject: "Data Communication & Networks", teacher: "Prof. Rumaan Bashir" },
    { subject: "Machine Learning", teacher: "Dr. Nawaz Ali Lone" },
    { subject: "Computer Fundamentals", teacher: "Dr. Nawaz Ali Lone" },
    { subject: "Natural Language Processing", teacher: "Dr. Shimu Firdoos" },
    { subject: "Analysis and Design of Algorithms", teacher: "Dr. Naira Shah" },
    { subject: "Bioinformatics", teacher: "Dr. Najmu Nissa" },
    { subject: "Computer Networks", teacher: "Dr. Syed Mohsin Saif" },
  ];

  for (const item of SEM3_SUBJECTS) {
    const teacherId = getTeacherId(item.teacher);
    let cls = await prisma.class.findFirst({
      where: {
        name: "MCA 3rd Sem",
        subject: item.subject,
        semester: 3,
      },
    });

    if (!cls) {
      await prisma.class.create({
        data: {
          name: "MCA 3rd Sem",
          section: "A",
          subject: item.subject,
          department,
          semester: 3,
          teacherId,
        },
      });
    } else {
      await prisma.class.update({
        where: { id: cls.id },
        data: { teacherId },
      });
    }
  }

  // 6. Demo Students with Roll Numbers and Course Allotment
  const sampleStudents = [
    { email: "student1@iust.ac.in", firstName: "Munazim", lastName: "Ashraf", regNo: "MCA-2024-001" },
    { email: "student2@iust.ac.in", firstName: "Sahil", lastName: "Ahmed", regNo: "MCA-2024-002" },
    { email: "student3@iust.ac.in", firstName: "Iqra", lastName: "Jan", regNo: "MCA-2024-003" },
  ];

  for (const s of sampleStudents) {
    const studentUser = await prisma.user.upsert({
      where: { email: s.email },
      update: {
        registrationNumber: s.regNo,
        isActive: true,
      },
      create: {
        email: s.email,
        password: defaultPassword,
        firstName: s.firstName,
        lastName: s.lastName,
        registrationNumber: s.regNo,
        role: "STUDENT",
        department,
        semester: 1,
        isActive: true,
      },
    });

    // Allot all timetable classes to student
    for (const classId of classIds) {
      await prisma.studentClass.upsert({
        where: {
          studentId_classId: {
            studentId: studentUser.id,
            classId,
          },
        },
        create: {
          studentId: studentUser.id,
          classId,
        },
        update: {},
      });
    }
  }

  console.log("✅ Official Timetable and Class Allotments seeded successfully!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
