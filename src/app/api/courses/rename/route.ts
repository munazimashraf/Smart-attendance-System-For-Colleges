import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const session = (await auth()) as { user?: { role?: string } } | null;
    const userRole = session?.user?.role;
    if (userRole !== "ADMIN" && userRole !== "HOD") {
      return NextResponse.json(
        { error: "Only admins and HODs can rename courses" },
        { status: 403 }
      );
    }

    const { oldCourseName, newCourseName } = await request.json();

    if (!oldCourseName || !newCourseName) {
      return NextResponse.json(
        { error: "Both oldCourseName and newCourseName are required" },
        { status: 400 }
      );
    }

    const trimmedOld = String(oldCourseName).trim();
    const trimmedNew = String(newCourseName).trim();

    if (!trimmedNew) {
      return NextResponse.json(
        { error: "New course name cannot be blank" },
        { status: 400 }
      );
    }

    if (trimmedOld.toLowerCase() === trimmedNew.toLowerCase()) {
      return NextResponse.json({
        success: true,
        message: "Course name is already set to this name",
        courseName: trimmedNew,
      });
    }

    // Check if course exists
    const matchingClasses = await prisma.class.findMany({
      where: { name: trimmedOld },
      select: { id: true },
    });

    if (matchingClasses.length === 0) {
      return NextResponse.json(
        { error: `Course "${trimmedOld}" not found` },
        { status: 404 }
      );
    }

    // Update Class entities and Question entities
    await prisma.$transaction(async (tx) => {
      await tx.class.updateMany({
        where: { name: trimmedOld },
        data: { name: trimmedNew },
      });

      try {
        await tx.user.updateMany({
          where: { subject: trimmedOld },
          data: { subject: trimmedNew },
        });
      } catch (_ue) {}

      try {
        await tx.question.updateMany({
          where: { courseName: trimmedOld },
          data: { courseName: trimmedNew },
        });
      } catch (_qe) {}
    });

    return NextResponse.json({
      success: true,
      oldCourseName: trimmedOld,
      newCourseName: trimmedNew,
      updatedClasses: matchingClasses.length,
      message: `Course successfully renamed from "${trimmedOld}" to "${trimmedNew}"!`,
    });
  } catch (error: any) {
    console.error("Rename course error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to rename course" },
      { status: 500 }
    );
  }
}
