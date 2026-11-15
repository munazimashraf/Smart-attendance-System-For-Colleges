import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import bcrypt from "bcrypt";
import { ensureAllCoursesClassesInDatabase, getCanonicalCourse } from "@/lib/sync-timetable";
import {
  MCA_SEM3_TIMETABLE,
  MIT_SEM3_TIMETABLE,
  FYUGP_SEM3_TIMETABLE,
  FYUGP_SEM5_TIMETABLE,
  MCA_SEM1_TIMETABLE,
} from "@/lib/timetable-data";

export const dynamic = "force-dynamic";

// Helper to extract unique academic subjects from a timetable definition
function extractSubjectsFromTimetable(tt: typeof MCA_SEM3_TIMETABLE): string[] {
  const set = new Set<string>();
  for (const d of tt.days) {
    for (const s of d.slots) {
      if (s.isLunch || !s.subject || s.subject.toUpperCase() === "LUNCH") continue;
      if (s.isSplit && s.splitOptions) {
        for (const opt of s.splitOptions) {
          if (opt.subject) set.add(opt.subject.trim());
        }
      } else {
        set.add(s.subject.trim());
      }
    }
  }
  return Array.from(set);
}

// Canonical course configurations
const CANONICAL_COURSES = [
  {
    courseName: "MCA",
    department: "Computer Science",
    allowedSemesters: [1, 2, 3, 4],
    defaultSemester: 3,
    initialSubjectsBySemester: {
      1: [],
      2: [],
      3: extractSubjectsFromTimetable(MCA_SEM3_TIMETABLE),
      4: [],
    } as Record<number, string[]>,
  },
  {
    courseName: "MIT",
    department: "Computer Science",
    allowedSemesters: [1, 2, 3, 4],
    defaultSemester: 3,
    initialSubjectsBySemester: {
      1: [],
      2: [],
      3: extractSubjectsFromTimetable(MIT_SEM3_TIMETABLE),
      4: [],
    } as Record<number, string[]>,
  },
  {
    courseName: "FYUGP",
    department: "Computer Science",
    allowedSemesters: [1, 2, 3, 4, 5, 6, 7, 8],
    defaultSemester: 5,
    initialSubjectsBySemester: {
      1: [],
      2: [],
      3: extractSubjectsFromTimetable(FYUGP_SEM3_TIMETABLE),
      4: [],
      5: extractSubjectsFromTimetable(FYUGP_SEM5_TIMETABLE),
      6: [],
      7: [],
      8: [],
    } as Record<number, string[]>,
  },
  {
    courseName: "MCA / MIT",
    department: "Computer Science",
    allowedSemesters: [1],
    defaultSemester: 1,
    initialSubjectsBySemester: {
      1: extractSubjectsFromTimetable(MCA_SEM1_TIMETABLE),
    } as Record<number, string[]>,
  },
];

// GET: Public list of courses, semesters, and subjects per semester for student self-registration
export async function GET() {
  try {
    try {
      await ensureAllCoursesClassesInDatabase();
    } catch (_e) {}

    // Clone initial subjects structure
    const coursesMap = new Map<
      string,
      {
        courseName: string;
        department: string;
        allowedSemesters: number[];
        defaultSemester: number;
        subjectsBySemester: Record<number, string[]>;
      }
    >();

    for (const c of CANONICAL_COURSES) {
      const subMap: Record<number, string[]> = {};
      for (const sem of c.allowedSemesters) {
        subMap[sem] = [...(c.initialSubjectsBySemester[sem] || [])];
      }
      coursesMap.set(c.courseName, {
        courseName: c.courseName,
        department: c.department,
        allowedSemesters: c.allowedSemesters,
        defaultSemester: c.defaultSemester,
        subjectsBySemester: subMap,
      });
    }

    const deptSet = new Set<string>(["Computer Science"]);

    // Fetch classes from database to enrich subjects per semester
    try {
      const classes = await prisma.class.findMany({
        select: {
          name: true,
          subject: true,
          department: true,
          semester: true,
        },
      });

      for (const cls of classes) {
        if (cls.department) {
          const normDept = cls.department.trim().toUpperCase() === "CSE" ? "Computer Science" : cls.department.trim();
          deptSet.add(normDept);
        }

        const targetKey = getCanonicalCourse(cls.name);

        if (targetKey && coursesMap.has(targetKey)) {
          const entry = coursesMap.get(targetKey)!;
          const sem = cls.semester;
          if (sem && entry.allowedSemesters.includes(sem)) {
            if (!entry.subjectsBySemester[sem]) {
              entry.subjectsBySemester[sem] = [];
            }
            if (cls.subject && !entry.subjectsBySemester[sem].includes(cls.subject.trim())) {
              entry.subjectsBySemester[sem].push(cls.subject.trim());
            }
          }
        }
      }
    } catch (_dbErr) {
      console.warn("Class enrichment error in register/student:", _dbErr);
    }

    // Cleanup CSE variations
    deptSet.delete("CSE");
    deptSet.delete("cse");
    deptSet.delete("Cse");

    const courseList = Array.from(coursesMap.values());

    return NextResponse.json({
      courses: courseList,
      courseNames: courseList.map((c) => c.courseName),
      departments: Array.from(deptSet).sort(),
    });
  } catch (error) {
    console.error("Fetch registration options error:", error);
    return NextResponse.json({
      courses: CANONICAL_COURSES,
      courseNames: CANONICAL_COURSES.map((c) => c.courseName),
      departments: ["Computer Science"],
    });
  }
}

// POST: Student Self-Registration (Pending Admin Confirmation)
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      firstName,
      lastName,
      email,
      password,
      registrationNumber,
      department,
      semester,
      courseName,
      phone,
      selectedSubjects,
    } = body;

    if (!firstName?.trim() || !lastName?.trim()) {
      return NextResponse.json(
        { error: "First and Last Name are required" },
        { status: 400 }
      );
    }
    if (!email?.trim()) {
      return NextResponse.json(
        { error: "Email address is required" },
        { status: 400 }
      );
    }
    if (!password || password.length < 6) {
      return NextResponse.json(
        { error: "Password must be at least 6 characters" },
        { status: 400 }
      );
    }
    if (!registrationNumber?.trim()) {
      return NextResponse.json(
        { error: "Student University Roll Number / Registration Number is required" },
        { status: 400 }
      );
    }

    const cleanCourse = (courseName || "MCA / MIT").trim();
    const semNum = Number(semester) || 1;

    // Validate course semester limits
    const canonical = CANONICAL_COURSES.find(
      (c) => c.courseName.toLowerCase() === cleanCourse.toLowerCase()
    );
    if (canonical) {
      if (!canonical.allowedSemesters.includes(semNum)) {
        return NextResponse.json(
          {
            error: `Semester ${semNum} is not valid for ${canonical.courseName}. Allowed semesters: ${canonical.allowedSemesters.join(", ")}`,
          },
          { status: 400 }
        );
      }
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanRegNo = registrationNumber.trim();

    // Check existing email
    const existingEmail = await prisma.user.findUnique({
      where: { email: cleanEmail },
    });
    if (existingEmail) {
      return NextResponse.json(
        { error: "An account with this email address already exists. Please login." },
        { status: 400 }
      );
    }

    // Check existing registration number
    const existingReg = await prisma.user.findUnique({
      where: { registrationNumber: cleanRegNo },
    });
    if (existingReg) {
      return NextResponse.json(
        { error: "A student with this Roll / Registration Number is already registered." },
        { status: 400 }
      );
    }

    // Hash password securely
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create student user with isActive: false (Pending Admin Confirmation)
    const newUser = await prisma.user.create({
      data: {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: cleanEmail,
        password: hashedPassword,
        registrationNumber: cleanRegNo,
        role: "STUDENT",
        department: department?.trim() || "Computer Science",
        semester: semNum,
        phone: phone?.trim() || null,
        subject: cleanCourse, // holds the requested course name
        isActive: false, // PENDING CONFIRMATION BY ADMIN
      },
    });

    // If specific classes/subjects were selected or exist for this course & semester, enroll them directly
    try {
      const canonicalProg = getCanonicalCourse(cleanCourse);
      const allClasses = await prisma.class.findMany({
        where: { semester: semNum },
        select: { id: true, name: true, subject: true, semester: true },
      });

      const matchingClasses = allClasses.filter((c) => {
        if (getCanonicalCourse(c.name) !== canonicalProg) return false;
        if (Array.isArray(selectedSubjects) && selectedSubjects.length > 0) {
          return selectedSubjects.some(
            (s: string) => s.trim().toLowerCase() === c.subject.trim().toLowerCase()
          );
        }
        return true;
      });

      for (const mc of matchingClasses) {
        await prisma.studentClass.create({
          data: {
            studentId: newUser.id,
            classId: mc.id,
          },
        });
      }
    } catch (_enrollErr) {
      console.warn("Student initial enrollment warning:", _enrollErr);
    }

    return NextResponse.json(
      {
        success: true,
        message:
          "Registration submitted successfully! Your account is pending confirmation by the Department Admin / HOD.",
        id: newUser.id,
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error("Student registration error:", error);
    if (error.code === "P2002") {
      return NextResponse.json(
        { error: "Email or Roll Number is already registered." },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: "Internal server error. Please try again." },
      { status: 500 }
    );
  }
}
