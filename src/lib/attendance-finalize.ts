import prisma from "@/lib/prisma";

/**
 * When attendance is finished/deactivated for a class on a given date:
 * Any registered student enrolled in the class who did not check in (scan QR)
 * is automatically recorded as ABSENT so their attendance percentage is properly deducted
 * and reflects on both Student and Teacher dashboards.
 */
export async function finalizeSessionAttendance(classId: string, inputDate?: string | Date) {
  try {
    let dateKey: Date;
    if (typeof inputDate === "string") {
      dateKey = new Date(`${inputDate.split("T")[0]}T00:00:00.000Z`);
    } else if (inputDate instanceof Date) {
      const dateStr = inputDate.toISOString().split("T")[0];
      dateKey = new Date(`${dateStr}T00:00:00.000Z`);
    } else {
      const todayStr = new Date().toISOString().split("T")[0];
      dateKey = new Date(`${todayStr}T00:00:00.000Z`);
    }

    // 1. Get all active registered students enrolled in this class
    const enrolled = await prisma.studentClass.findMany({
      where: {
        classId,
        student: {
          isActive: true,
          role: "STUDENT",
          NOT: {
            email: { startsWith: "guest_" },
          },
        },
      },
      select: {
        studentId: true,
      },
    });

    if (enrolled.length === 0) {
      return { markedAbsentCount: 0, totalEnrolled: 0 };
    }

    // 2. Fetch students who already have an attendance record for this class and date
    const existing = await prisma.attendance.findMany({
      where: {
        classId,
        date: dateKey,
      },
      select: {
        studentId: true,
        status: true,
      },
    });

    const recordedStudentIds = new Set(existing.map((e) => e.studentId));

    // 3. Mark absent for all enrolled students who didn't scan or check in
    let markedAbsentCount = 0;
    for (const item of enrolled) {
      if (!recordedStudentIds.has(item.studentId)) {
        try {
          await prisma.attendance.upsert({
            where: {
              studentId_classId_date: {
                studentId: item.studentId,
                classId,
                date: dateKey,
              },
            },
            update: {}, // Keep existing if created in a concurrent scan
            create: {
              studentId: item.studentId,
              classId,
              date: dateKey,
              status: "ABSENT",
              method: "AUTO",
              remarks: "Absent - Did not check in",
            },
          });
          markedAbsentCount++;
        } catch (_err) {
          // Non-blocking for concurrency
        }
      }
    }

    return { markedAbsentCount, totalEnrolled: enrolled.length };
  } catch (error) {
    console.error("Error finalizing attendance session:", error);
    return { markedAbsentCount: 0, totalEnrolled: 0 };
  }
}
