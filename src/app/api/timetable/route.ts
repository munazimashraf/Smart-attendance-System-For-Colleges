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
import {
  syncAllTimetablesToDatabase,
  ensureMcaSem3ClassesInDatabase,
  ensureMitSem3ClassesInDatabase,
  ensureFyugpSem3ClassesInDatabase,
  ensureFyugpSem5ClassesInDatabase,
  getCanonicalCourse,
} from "@/lib/sync-timetable";
import { formatTimeOnly } from "@/lib/timetable";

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
            if (sub.includes("fyugp")) {
              userEnrolledCourse = "FYUGP";
              userEnrolledSemester = sub.includes("5") ? 5 : 1;
            } else if (sub.includes("mit")) {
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
          } else if (userEnrolledCourse === "FYUGP 3rd Sem") {
            userEnrolledCourse = "FYUGP";
            userEnrolledSemester = 3;
          } else if (userEnrolledCourse === "FYUGP 5th Sem") {
            userEnrolledCourse = "FYUGP";
            userEnrolledSemester = 5;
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

    const courseNamesSet = new Set<string>(["MCA", "MIT", "FYUGP", "MCA / MIT"]);
    dbClasses.forEach((c) => {
      if (c.name) {
        if (c.name === "MCA 3rd Sem") {
          courseNamesSet.add("MCA");
        } else if (c.name === "MIT 3rd Sem") {
          courseNamesSet.add("MIT");
        } else if (c.name === "FYUGP 5th Sem") {
          courseNamesSet.add("FYUGP");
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
      } else if (courseIdParam === "FYUGP_SEM3") {
        selectedCourse = "FYUGP";
        selectedSemester = 3;
      } else if (courseIdParam === "FYUGP_SEM5") {
        selectedCourse = "FYUGP";
        selectedSemester = 5;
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

    // Auto-ensure standard official timetables in DB
    if (selectedCourse === "MCA" && selectedSemester === 3) {
      await ensureMcaSem3ClassesInDatabase().catch(() => {});
    } else if (selectedCourse === "MIT" && selectedSemester === 3) {
      await ensureMitSem3ClassesInDatabase().catch(() => {});
    } else if (selectedCourse === "FYUGP" && selectedSemester === 3) {
      await ensureFyugpSem3ClassesInDatabase().catch(() => {});
    } else if (selectedCourse === "FYUGP" && selectedSemester === 5) {
      await ensureFyugpSem5ClassesInDatabase().catch(() => {});
    }

    // 3. Resolve the timetable schedule:
    // Check if there are database classes & timetable entries for this course and semester
    const targetProg = getCanonicalCourse(selectedCourse);
    const allClassesInSem = await prisma.class.findMany({
      where: {
        semester: selectedSemester,
      },
      include: {
        teacher: {
          select: { firstName: true, lastName: true },
        },
        timetableEntries: {
          where: { isActive: true },
          orderBy: { startTime: "asc" },
        },
      },
    });

    const matchingClasses = allClassesInSem.filter(
      (c) => getCanonicalCourse(c.name) === targetProg
    );

    const hasDbSlots = matchingClasses.some((c) => c.timetableEntries.length > 0);

    let selectedSchedule: CourseTimetable | null = null;

    if (hasDbSlots) {
      // Build dynamic timetable from database entries
      const DAYS = [
        { day: "Mon", dayName: "Monday", dayOfWeek: 1 },
        { day: "Tue", dayName: "Tuesday", dayOfWeek: 2 },
        { day: "Wed", dayName: "Wednesday", dayOfWeek: 3 },
        { day: "Thu", dayName: "Thursday", dayOfWeek: 4 },
        { day: "Fri", dayName: "Friday", dayOfWeek: 5 },
      ];

      const days = DAYS.map((d) => {
        const slots: any[] = [];
        const seenSlotKeys = new Set<string>();
        for (const cls of matchingClasses) {
          for (const entry of cls.timetableEntries) {
            if (entry.dayOfWeek === d.dayOfWeek) {
              const startStr = formatTimeOnly(entry.startTime);
              const endStr = formatTimeOnly(entry.endTime);
              const dedupeKey = `${startStr}_${cls.subject.toLowerCase().trim()}`;
              if (seenSlotKeys.has(dedupeKey)) continue;
              seenSlotKeys.add(dedupeKey);

              const teacherName = cls.teacher
                ? `${cls.teacher.firstName} ${cls.teacher.lastName}`.trim()
                : "Faculty";

              // Determine period index
              let periodNum: number | string = 1;
              if (startStr.startsWith("9:40") || startStr.startsWith("09:40") || startStr.startsWith("9:10") || startStr.startsWith("09:10")) {
                periodNum = 1;
              } else if (startStr.startsWith("10:30") || startStr.startsWith("10:10") || startStr.startsWith("10:20")) {
                periodNum = 2;
              } else if (startStr.startsWith("11:20") || startStr.startsWith("11:10")) {
                periodNum = 3;
              } else if (startStr.startsWith("12:10")) {
                periodNum = 4;
              } else if (startStr.startsWith("1:55") || startStr.startsWith("13:55")) {
                periodNum = 5;
              } else if (startStr.startsWith("2:45") || startStr.startsWith("2:55") || startStr.startsWith("14:45")) {
                periodNum = 6;
              } else if (startStr.startsWith("3:35") || startStr.startsWith("3:55") || startStr.startsWith("15:35")) {
                periodNum = 7;
              }

              const isLab = cls.subject.toLowerCase().includes("lab");

              slots.push({
                period: periodNum,
                time: `${startStr} - ${endStr}`,
                subject: cls.subject,
                teacher: teacherName,
                room: entry.room || "Room Assigned",
                isLab,
              });
            }
          }
        }

        // Sort slots by period number
        slots.sort((a, b) => Number(a.period || 0) - Number(b.period || 0));

        // Add lunch slot in the middle if periods exist
        if (slots.length > 0) {
          const insertIdx = slots.findIndex((s) => Number(s.period) >= 5);
          const lunchSlot = { period: "LUNCH", subject: "LUNCH", isLunch: true };
          if (insertIdx !== -1) {
            slots.splice(insertIdx, 0, lunchSlot);
          } else {
            slots.push(lunchSlot);
          }
        }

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
        title: `Class Timetable — ${selectedCourse}, Semester ${selectedSemester === 1 ? "1st" : selectedSemester === 2 ? "2nd" : selectedSemester === 3 ? "3rd" : `${selectedSemester}th`}`,
        subtitle: `Department of Computer Science — Academic Year 2026`,
        department: "Computer Science",
        periods: CS_DEPARTMENT_PERIODS,
        days,
      };
    } else {
      // Check preset official timetables
      selectedSchedule = findCourseTimetable(selectedCourse, selectedSemester);

      if (!selectedSchedule) {
        // Return blank schedule grid so added slots immediately reflect
        selectedSchedule = {
          id: `${selectedCourse.replace(/\s+/g, "_")}_SEM${selectedSemester}`,
          courseName: selectedCourse,
          semester: selectedSemester,
          section: "A",
          title: `Class Timetable — ${selectedCourse}, Semester ${selectedSemester === 1 ? "1st" : selectedSemester === 2 ? "2nd" : selectedSemester === 3 ? "3rd" : `${selectedSemester}th`}`,
          subtitle: `Department of Computer Science — Academic Year 2026`,
          department: "Computer Science",
          periods: CS_DEPARTMENT_PERIODS,
          days: [
            { day: "Mon", dayName: "Monday", dayOfWeek: 1, slots: [] },
            { day: "Tue", dayName: "Tuesday", dayOfWeek: 2, slots: [] },
            { day: "Wed", dayName: "Wednesday", dayOfWeek: 3, slots: [] },
            { day: "Thu", dayName: "Thursday", dayOfWeek: 4, slots: [] },
            { day: "Fri", dayName: "Friday", dayOfWeek: 5, slots: [] },
          ],
        };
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
      availableSemesters: [1, 2, 3, 4, 5, 6, 7, 8],
      availablePresets: [
        { id: "MCA_SEM3", courseName: "MCA", semester: 3, label: "MCA — Semester 3rd (Autumn 2026 Official)", isOfficial: true },
        { id: "MIT_SEM3", courseName: "MIT", semester: 3, label: "MIT — Semester 3rd (Autumn 2026 Official)", isOfficial: true },
        { id: "FYUGP_SEM3", courseName: "FYUGP", semester: 3, label: "FYUGP — Semester 3rd (Autumn 2026 Official)", isOfficial: true },
        { id: "FYUGP_SEM5", courseName: "FYUGP", semester: 5, label: "FYUGP — Semester 5th (Autumn 2026 Official)", isOfficial: true },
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
      coursesList: ["MCA", "MIT", "FYUGP", "MCA / MIT"],
      availableSemesters: [1, 2, 3, 4, 5, 6, 7, 8],
      availablePresets: [
        { id: "MCA_SEM3", courseName: "MCA", semester: 3, label: "MCA — Semester 3rd (Autumn 2026 Official)", isOfficial: true },
        { id: "MIT_SEM3", courseName: "MIT", semester: 3, label: "MIT — Semester 3rd (Autumn 2026 Official)", isOfficial: true },
        { id: "FYUGP_SEM3", courseName: "FYUGP", semester: 3, label: "FYUGP — Semester 3rd (Autumn 2026 Official)", isOfficial: true },
        { id: "FYUGP_SEM5", courseName: "FYUGP", semester: 5, label: "FYUGP — Semester 5th (Autumn 2026 Official)", isOfficial: true },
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
