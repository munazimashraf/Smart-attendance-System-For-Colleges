import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import {
  MCA_SEM3_TIMETABLE,
  ALL_COURSE_TIMETABLES,
  findCourseTimetable,
  CourseTimetable,
  CS_DEPARTMENT_PERIODS,
} from "@/lib/timetable-data";
import { syncAllTimetablesToDatabase } from "@/lib/sync-timetable";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const courseParam = searchParams.get("course") || searchParams.get("courseName");
    const semesterParam = searchParams.get("semester");
    const courseIdParam = searchParams.get("courseId");

    // Detect session user & role
    const session = await auth();
    const currentUser = session?.user as any;
    let userEnrolledCourse: string | null = null;
    let userEnrolledSemester: number | null = null;

    if (currentUser?.id) {
      try {
        const dbUser = await prisma.user.findUnique({
          where: { id: currentUser.id },
          select: {
            id: true,
            role: true,
            subject: true,
            department: true,
            studentClasses: {
              include: {
                class: {
                  select: {
                    name: true,
                    semester: true,
                  },
                },
              },
              take: 5,
            },
          },
        });

        if (dbUser) {
          if (dbUser.studentClasses && dbUser.studentClasses.length > 0) {
            const firstClass = dbUser.studentClasses[0].class;
            userEnrolledCourse = firstClass.name;
            userEnrolledSemester = firstClass.semester || 1;
          }

          if (!userEnrolledCourse && dbUser.subject) {
            const sub = dbUser.subject.toLowerCase();
            if (sub.includes("mit")) {
              userEnrolledCourse = "MIT";
              userEnrolledSemester = sub.includes("1") ? 1 : 3;
            } else if (sub.includes("mca")) {
              userEnrolledCourse = sub.includes("1") ? "MCA / MIT" : "MCA";
              userEnrolledSemester = sub.includes("1") ? 1 : 3;
            }
          }

          // Normalize course name
          if (userEnrolledCourse === "MCA 3rd Sem") {
            userEnrolledCourse = "MCA";
            userEnrolledSemester = 3;
          } else if (userEnrolledCourse === "MIT 3rd Sem") {
            userEnrolledCourse = "MIT";
            userEnrolledSemester = 3;
          }
        }
      } catch (_userErr) {
        // Non-fatal
      }
    }

    // 1. Fetch all distinct courses from database
    let dbClasses: any[] = [];
    try {
      dbClasses = await prisma.class.findMany({
        select: {
          name: true,
          semester: true,
          subject: true,
          department: true,
        },
      });
    } catch (_e) {}

    const courseNamesSet = new Set<string>(["MCA", "MIT", "MCA / MIT"]);
    dbClasses.forEach((c) => {
      if (c.name) {
        if (c.name === "MCA 3rd Sem") {
          courseNamesSet.add("MCA");
        } else {
          courseNamesSet.add(c.name);
        }
      }
    });

    const coursesList = Array.from(courseNamesSet);

    // 2. Resolve selected course and semester
    let selectedCourse = userEnrolledCourse || "MCA";
    let selectedSemester = userEnrolledSemester || 3;

    if (courseIdParam) {
      if (courseIdParam === "MCA_SEM3") {
        selectedCourse = "MCA";
        selectedSemester = 3;
      } else if (courseIdParam === "MIT_SEM3") {
        selectedCourse = "MIT";
        selectedSemester = 3;
      } else if (courseIdParam === "MCA_SEM1" || courseIdParam === "MCA_MIT_SEM1") {
        selectedCourse = "MCA / MIT";
        selectedSemester = 1;
      } else {
        const found = ALL_COURSE_TIMETABLES.find((c) => c.id === courseIdParam);
        if (found) {
          selectedCourse = found.courseName;
          selectedSemester = found.semester;
        }
      }
    } else if (courseParam) {
      selectedCourse = courseParam.trim();
      selectedSemester = semesterParam ? parseInt(semesterParam, 10) || 1 : 3;
    }

    // 3. Resolve the timetable schedule:
    // Check preset official timetables first
    let selectedSchedule: CourseTimetable | null = findCourseTimetable(selectedCourse, selectedSemester);

    // If not in presets, check if there are database timetable entries for this course and semester
    if (!selectedSchedule) {
      const matchingClasses = await prisma.class.findMany({
        where: {
          name: { equals: selectedCourse, mode: "insensitive" },
          semester: selectedSemester,
        },
        include: {
          teacher: {
            select: { firstName: true, lastName: true },
          },
          timetableEntries: {
            where: { isActive: true },
          },
        },
      });

      if (matchingClasses.length > 0) {
        // Construct dynamic timetable from database records
        const DAYS = [
          { day: "Mon", dayName: "Monday", dayOfWeek: 1 },
          { day: "Tue", dayName: "Tuesday", dayOfWeek: 2 },
          { day: "Wed", dayName: "Wednesday", dayOfWeek: 3 },
          { day: "Thu", dayName: "Thursday", dayOfWeek: 4 },
          { day: "Fri", dayName: "Friday", dayOfWeek: 5 },
        ];

        const days = DAYS.map((d) => {
          const slots: any[] = [];
          for (const cls of matchingClasses) {
            for (const entry of cls.timetableEntries) {
              if (entry.dayOfWeek === d.dayOfWeek) {
                const teacherName = cls.teacher ? `${cls.teacher.firstName} ${cls.teacher.lastName}`.trim() : "Faculty";
                slots.push({
                  period: 1, // default or calculated
                  subject: cls.subject,
                  teacher: teacherName,
                  room: entry.room || "R-24 AB-1",
                  isLab: cls.subject.toLowerCase().includes("lab"),
                });
              }
            }
          }

          // Add lunch slot
          slots.push({ period: "LUNCH", subject: "LUNCH", isLunch: true });

          return {
            day: d.day,
            dayName: d.dayName,
            dayOfWeek: d.dayOfWeek,
            slots,
          };
        });

        selectedSchedule = {
          id: `${selectedCourse.replace(/\s+/g, "_")}_SEM${selectedSemester}`,
          courseName: selectedCourse,
          semester: selectedSemester,
          section: "A",
          title: `Class Timetable — ${selectedCourse}, Semester ${selectedSemester === 1 ? "1st" : selectedSemester === 3 ? "3rd" : `${selectedSemester}th`}`,
          subtitle: `Department of Computer Science — Academic Year 2026`,
          department: "Computer Science",
          periods: CS_DEPARTMENT_PERIODS,
          days,
        };
      } else {
        // Fallback default
        selectedSchedule = MCA_SEM3_TIMETABLE;
      }
    }

    // Auto-sync database if empty
    try {
      const dbEntriesCount = await prisma.timetable.count({ where: { isActive: true } });
      if (dbEntriesCount === 0) {
        await syncAllTimetablesToDatabase();
      }
    } catch (_e) {}

    const finalSchedule = selectedSchedule || MCA_SEM3_TIMETABLE;

    return NextResponse.json({
      activeCourseId: finalSchedule.id,
      selectedCourse,
      selectedSemester,
      userEnrolledCourse,
      userEnrolledSemester,
      coursesList,
      availableSemesters: [1, 2, 3, 4, 5, 6],
      availablePresets: [
        { id: "MCA_SEM3", courseName: "MCA", semester: 3, label: "MCA — Semester 3rd (Autumn 2026 Official)", isOfficial: true },
        { id: "MIT_SEM3", courseName: "MIT", semester: 3, label: "MIT — Semester 3rd (Autumn 2026 Official)", isOfficial: true },
        { id: "MCA_SEM1", courseName: "MCA / MIT", semester: 1, label: "MCA / MIT — Semester 1st", isOfficial: false },
      ],
      schedule: finalSchedule,
    });
  } catch (error: any) {
    console.error("Timetable fetch error:", error);
    return NextResponse.json({
      activeCourseId: MCA_SEM3_TIMETABLE.id,
      selectedCourse: "MCA",
      selectedSemester: 3,
      userEnrolledCourse: null,
      userEnrolledSemester: null,
      coursesList: ["MCA", "MIT", "MCA / MIT"],
      availableSemesters: [1, 2, 3, 4, 5, 6],
      availablePresets: [
        { id: "MCA_SEM3", courseName: "MCA", semester: 3, label: "MCA — Semester 3rd (Autumn 2026 Official)", isOfficial: true },
        { id: "MIT_SEM3", courseName: "MIT", semester: 3, label: "MIT — Semester 3rd (Autumn 2026 Official)", isOfficial: true },
        { id: "MCA_SEM1", courseName: "MCA / MIT", semester: 1, label: "MCA / MIT — Semester 1st", isOfficial: false },
      ],
      schedule: MCA_SEM3_TIMETABLE,
    });
  }
}

// POST endpoint to sync official timetables to database classes and timetable slots
export async function POST(_request: NextRequest) {
  try {
    const session = await auth();
    const userRole = (session?.user as any)?.role;
    if (userRole !== "ADMIN" && userRole !== "HOD" && userRole !== "TEACHER") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const res = await syncAllTimetablesToDatabase();

    return NextResponse.json({
      success: true,
      message: `Official Timetables Synced! Assigned ${res.totalClasses} course subjects to teachers with ${res.totalSlots} weekly slots across MCA (3rd Sem) and MCA / MIT (1st Sem).`,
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
