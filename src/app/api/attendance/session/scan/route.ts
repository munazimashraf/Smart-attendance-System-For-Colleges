import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export async function POST(request: NextRequest) {
  try {
    const { token, deviceId, rollNumber } = await request.json();

    if (!token || typeof token !== "string") {
      return NextResponse.json({ error: "Invalid attendance QR code" }, { status: 400 });
    }

    if (!rollNumber || typeof rollNumber !== "string" || !rollNumber.trim()) {
      return NextResponse.json({ error: "Please enter your roll number" }, { status: 400 });
    }

    const cleanRollNo = rollNumber.trim();

    // 1. Verify active QR session
    const attendanceSession = await prisma.attendanceSession.findUnique({
      where: { token: token.trim() },
      include: {
        class: true,
      },
    });

    if (!attendanceSession || !attendanceSession.active || attendanceSession.expiresAt <= new Date()) {
      return NextResponse.json({
        error: "This attendance QR code has expired or is inactive. Please ask your teacher to refresh it.",
      }, { status: 400 });
    }

    // 2. Fetch student from database by Roll Number (registrationNumber) using index
    let student = await prisma.user.findFirst({
      where: {
        OR: [
          { registrationNumber: cleanRollNo },
          { registrationNumber: cleanRollNo.toUpperCase() },
          { registrationNumber: cleanRollNo.toLowerCase() },
        ],
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        registrationNumber: true,
        department: true,
        semester: true,
      },
    });

    // If student is not registered in advance, create a student entry on the fly
    if (!student) {
      const safeRoll = cleanRollNo.replace(/[^a-zA-Z0-9_-]/g, "_");
      const tempEmail = `roll_${safeRoll.toLowerCase()}_${Date.now()}@temp.iust.ac.in`;
      try {
        student = await prisma.user.create({
          data: {
            firstName: "Student",
            lastName: cleanRollNo,
            email: tempEmail,
            password: "temp_student_auto_created",
            role: "STUDENT",
            registrationNumber: cleanRollNo,
            department: attendanceSession.class.department || "Computer Science",
            semester: attendanceSession.class.semester || 1,
          },
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            registrationNumber: true,
            department: true,
            semester: true,
          },
        });
      } catch {
        // Fallback in case of concurrent scan
        student = await prisma.user.findFirst({
          where: { registrationNumber: cleanRollNo },
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            registrationNumber: true,
            department: true,
            semester: true,
          },
        });
        if (!student) {
          return NextResponse.json({
            error: `Unable to register attendance for roll number ${cleanRollNo}. Please try again.`,
          }, { status: 500 });
        }
      }
    }

    // 3. Automatically ensure enrollment in this class created by admin
    await prisma.studentClass.upsert({
      where: {
        studentId_classId: {
          studentId: student.id,
          classId: attendanceSession.classId,
        },
      },
      update: {},
      create: {
        studentId: student.id,
        classId: attendanceSession.classId,
      },
    });

    // 4. Mark attendance for today (set to local midnight)
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const forwardedFor = request.headers.get("x-forwarded-for");
    const ipAddress =
      forwardedFor?.split(",")[0]?.trim() ||
      request.headers.get("x-real-ip") ||
      "unknown";

    const attendance = await prisma.attendance.upsert({
      where: {
        studentId_classId_date: {
          studentId: student.id,
          classId: attendanceSession.classId,
          date: today,
        },
      },
      update: {
        status: "PRESENT",
        checkInTime: new Date(),
        method: "QR",
        deviceId: typeof deviceId === "string" ? deviceId : null,
        ipAddress,
      },
      create: {
        studentId: student.id,
        classId: attendanceSession.classId,
        date: today,
        status: "PRESENT",
        checkInTime: new Date(),
        method: "QR",
        deviceId: typeof deviceId === "string" ? deviceId : null,
        ipAddress,
      },
    });

    return NextResponse.json({
      success: true,
      attendance,
      studentName: `${student.firstName} ${student.lastName}`,
      rollNumber: student.registrationNumber || cleanRollNo,
      email: student.email,
      className: attendanceSession.class.name,
      subject: attendanceSession.class.subject,
      section: attendanceSession.class.section,
      semester: attendanceSession.class.semester,
      classRegisteredDate: attendanceSession.class.createdAt
        ? new Date(attendanceSession.class.createdAt).toLocaleDateString("en-IN")
        : "-",
      message: "Attendance marked present successfully!",
    }, { status: 201 });
  } catch (error: any) {
    console.error("Scan attendance QR error:", error);
    return NextResponse.json({
      error: error?.message || "Internal server error while marking attendance",
    }, { status: 500 });
  }
}
