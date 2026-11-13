import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(_request: NextRequest) {
  try {
    const session = await auth();
    const role = (session?.user as any)?.role;

    if (role !== "ADMIN" && role !== "HOD") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const pendingStudents = await prisma.user.findMany({
      where: {
        role: "STUDENT",
        isActive: false,
      },
    });

    if (pendingStudents.length === 0) {
      return NextResponse.json({ message: "No pending student requests to approve", count: 0 });
    }

    let approvedCount = 0;

    for (const student of pendingStudents) {
      await prisma.user.update({
        where: { id: student.id },
        data: { isActive: true },
      });

      const courseName = student.subject || "B.Tech CSE / MCA";
      const courseClasses = await prisma.class.findMany({
        where: { name: courseName },
        select: { id: true },
      });

      for (const cls of courseClasses) {
        await prisma.studentClass.upsert({
          where: {
            studentId_classId: {
              studentId: student.id,
              classId: cls.id,
            },
          },
          create: {
            studentId: student.id,
            classId: cls.id,
          },
          update: {},
        });
      }
      approvedCount++;
    }

    return NextResponse.json({
      success: true,
      message: `Successfully approved and enrolled ${approvedCount} students!`,
      approvedCount,
    });
  } catch (error: any) {
    console.error("Approve all error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
