import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    const userRole = (session?.user as any)?.role;
    if (userRole !== "ADMIN" && userRole !== "HOD") {
      return NextResponse.json(
        { error: "Only administrators and HODs can remove allotted subjects from teachers" },
        { status: 403 }
      );
    }

    const { classId, teacherId } = await request.json();
    if (!classId) {
      return NextResponse.json({ error: "classId is required" }, { status: 400 });
    }

    const targetClass = await prisma.class.findUnique({
      where: { id: classId },
      include: { teacher: true },
    });

    if (!targetClass) {
      return NextResponse.json({ error: "Class/Subject not found" }, { status: 404 });
    }

    // Optional check: if teacherId was provided, ensure the class is currently assigned to this teacher
    if (teacherId && targetClass.teacherId !== teacherId) {
      return NextResponse.json(
        { error: "Subject is not currently allotted to this teacher" },
        { status: 400 }
      );
    }

    // Find fallback admin / HOD to maintain database foreign key integrity
    const sessionUserId = (session?.user as any)?.id;
    const fallbackAdmin =
      (sessionUserId ? await prisma.user.findUnique({ where: { id: sessionUserId } }) : null) ||
      (await prisma.user.findFirst({ where: { role: { in: ["ADMIN", "HOD"] } } }));

    if (!fallbackAdmin) {
      return NextResponse.json({ error: "No administrator found for fallback assignment" }, { status: 500 });
    }

    await prisma.$transaction([
      prisma.class.update({
        where: { id: classId },
        data: { teacherId: fallbackAdmin.id },
      }),
      prisma.timetable.updateMany({
        where: { classId },
        data: { teacherId: fallbackAdmin.id },
      }),
    ]);

    return NextResponse.json({
      success: true,
      message: `Subject "${targetClass.subject}" removed from teacher successfully`,
    });
  } catch (error: any) {
    console.error("Unassign teacher error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to remove subject from teacher" },
      { status: 500 }
    );
  }
}
