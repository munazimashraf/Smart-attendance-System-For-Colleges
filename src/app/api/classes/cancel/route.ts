import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { saveCancellation, removeCancellation, getCancellation, ClassCancellation } from "@/lib/class-cancellations";
import { randomUUID } from "crypto";

export const dynamic = "force-dynamic";

function getTodayString(): string {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const classId = searchParams.get("classId");
    const date = searchParams.get("date") || getTodayString();

    if (!classId) {
      return NextResponse.json({ error: "classId is required" }, { status: 400 });
    }

    const cancellation = await getCancellation(classId, date);
    return NextResponse.json({
      isCancelled: !!cancellation,
      cancellation: cancellation || null,
    });
  } catch (err: any) {
    console.error("Error getting class cancellation:", err);
    return NextResponse.json({ error: "Failed to check cancellation" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    const user = session?.user as { id?: string; role?: string; firstName?: string; lastName?: string } | undefined;

    if (!user?.id || !["TEACHER", "HOD", "ADMIN"].includes(user.role || "")) {
      return NextResponse.json({ error: "Only teaching staff and admins can cancel classes" }, { status: 403 });
    }

    const { classId, date: inputDate, reason: inputReason } = await request.json();

    if (!classId) {
      return NextResponse.json({ error: "classId is required" }, { status: 400 });
    }

    const date = inputDate || getTodayString();
    const reason = inputReason?.trim() || "Faculty unavailable / Class cancelled for today";

    const classRecord = await prisma.class.findUnique({
      where: { id: classId },
      include: {
        teacher: { select: { id: true, firstName: true, lastName: true } },
        studentClasses: { select: { studentId: true } },
      },
    });

    if (!classRecord) {
      return NextResponse.json({ error: "Class not found" }, { status: 404 });
    }

    // If teacher, verify they teach this class (or unassigned class)
    if (user.role === "TEACHER" && classRecord.teacherId && classRecord.teacherId !== user.id) {
      return NextResponse.json({ error: "You can only cancel your own classes" }, { status: 403 });
    }

    const teacherName = `${user.firstName || classRecord.teacher?.firstName || "Teacher"} ${user.lastName || classRecord.teacher?.lastName || ""}`.trim();

    const cancellation: ClassCancellation = {
      id: randomUUID(),
      classId,
      className: classRecord.name,
      subject: classRecord.subject,
      section: classRecord.section,
      date,
      reason,
      teacherId: user.id,
      teacherName,
      cancelledAt: new Date().toISOString(),
    };

    await saveCancellation(cancellation);

    // Notify enrolled students in database
    if (classRecord.studentClasses && classRecord.studentClasses.length > 0) {
      try {
        await prisma.notification.createMany({
          data: classRecord.studentClasses.map((sc) => ({
            userId: sc.studentId,
            title: `🚫 Class Cancelled: ${classRecord.subject}`,
            message: `${classRecord.subject} (${classRecord.name} Sec ${classRecord.section}) has been cancelled for today (${date}) by ${teacherName}. Reason: ${reason}`,
            type: "CLASS_REMINDER",
          })),
        });
      } catch (notifErr) {
        console.warn("Could not insert student notifications:", notifErr);
      }
    }

    return NextResponse.json({
      success: true,
      message: `Class "${classRecord.subject}" has been cancelled for today (${date}). Enrolled students have been notified.`,
      cancellation,
    });
  } catch (error: any) {
    console.error("Cancel class error:", error);
    return NextResponse.json({ error: "Failed to cancel class", detail: error?.message }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session = await auth();
    const user = session?.user as { id?: string; role?: string } | undefined;

    if (!user?.id || !["TEACHER", "HOD", "ADMIN"].includes(user.role || "")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const classId = searchParams.get("classId");
    const date = searchParams.get("date") || getTodayString();

    if (!classId) {
      return NextResponse.json({ error: "classId is required" }, { status: 400 });
    }

    await removeCancellation(classId, date);

    return NextResponse.json({
      success: true,
      message: "Class cancellation reversed. Class is scheduled as normal.",
    });
  } catch (error: any) {
    console.error("Uncancel class error:", error);
    return NextResponse.json({ error: "Failed to resume class" }, { status: 500 });
  }
}
