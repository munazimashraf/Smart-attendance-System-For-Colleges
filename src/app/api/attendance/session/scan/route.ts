import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";

export async function POST(request: NextRequest) {
  try {
    const session = await auth() as { user?: { id?: string; role?: string } } | null;
    const user = session?.user as { id?: string; role?: string } | undefined;
    if (!user?.id) {
      return NextResponse.json({ error: "Please log in before scanning" }, { status: 401 });
    }
    const { token, deviceId, rollNumber } = await request.json();
    if (!token || typeof token !== "string") {
      return NextResponse.json({ error: "Invalid attendance QR code" }, { status: 400 });
    }
    if (!deviceId || typeof deviceId !== "string" || deviceId.length > 100) {
      return NextResponse.json({ error: "This browser does not have a valid attendance device ID" }, { status: 400 });
    }
    if (!rollNumber || typeof rollNumber !== "string" || rollNumber.trim().length > 100) {
      return NextResponse.json({ error: "A valid roll number is required" }, { status: 400 });
    }

    const attendanceSession = await prisma.attendanceSession.findUnique({
      where: { token },
      include: { class: true },
    });
    if (!attendanceSession || !attendanceSession.active || attendanceSession.expiresAt <= new Date()) {
      return NextResponse.json({ error: "This attendance QR code has expired" }, { status: 400 });
    }

    const student = await prisma.user.findFirst({
      where: { registrationNumber: rollNumber.trim(), role: "STUDENT" },
      select: { id: true, firstName: true, lastName: true },
    });
    if (!student) {
      return NextResponse.json({ error: "No student found with this roll number" }, { status: 404 });
    }

    const enrollment = await prisma.studentClass.findUnique({
      where: { studentId_classId: { studentId: student.id, classId: attendanceSession.classId } },
    });
    if (!enrollment) {
      return NextResponse.json({ error: "You are not enrolled in this class" }, { status: 403 });
    }

    const date = new Date();
    date.setHours(0, 0, 0, 0);
    const forwardedFor = request.headers.get("x-forwarded-for");
    const ipAddress = forwardedFor?.split(",")[0]?.trim() ||
      request.headers.get("x-real-ip") ||
      "unknown";
    const attendance = await prisma.attendance.upsert({
      where: { studentId_classId_date: { studentId: student.id, classId: attendanceSession.classId, date } },
      update: { status: "PRESENT", checkInTime: new Date(), method: "QR_CODE", deviceId, ipAddress },
      create: {
        studentId: student.id,
        classId: attendanceSession.classId,
        date,
        status: "PRESENT",
        checkInTime: new Date(),
        method: "QR_CODE",
        deviceId,
        ipAddress,
      },
    });

    return NextResponse.json({
      attendance,
      className: attendanceSession.class.subject,
      studentName: `${student.firstName} ${student.lastName}`,
      message: "Attendance marked present",
    }, { status: 201 });
  } catch (error) {
    console.error("Scan attendance QR error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
