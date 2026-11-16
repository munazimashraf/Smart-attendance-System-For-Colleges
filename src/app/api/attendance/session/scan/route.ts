import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { verifyDynamicQrPayload, getSessionLimit } from "@/lib/dynamic-qr";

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

    // 1. Verify dynamic rolling QR token (rotates every 5 seconds to prevent proxy / photo sharing)
    const verification = verifyDynamicQrPayload(token);
    if (!verification.valid || !verification.masterToken) {
      return NextResponse.json(
        { error: verification.error || "This QR code has expired. Please scan the live QR code directly from the teacher's screen." },
        { status: 400 }
      );
    }

    const masterToken = verification.masterToken;

    // 2. Verify active QR session in database
    const attendanceSession = await prisma.attendanceSession.findUnique({
      where: { token: masterToken },
      include: {
        class: true,
      },
    });

    if (!attendanceSession || !attendanceSession.active || attendanceSession.expiresAt <= new Date()) {
      return NextResponse.json({
        error: "This attendance session has ended or is inactive. Please ask your teacher to refresh it.",
      }, { status: 400 });
    }

    // 2b. Check attendance limit (if set by teacher)
    const limit = getSessionLimit(masterToken);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (limit !== null && limit > 0) {
      const currentPresentCount = await prisma.attendance.count({
        where: {
          classId: attendanceSession.classId,
          date: today,
          status: "PRESENT",
        },
      });

      if (currentPresentCount >= limit) {
        // Auto-deactivate session in database as limit is reached
        await prisma.attendanceSession.update({
          where: { id: attendanceSession.id },
          data: { active: false },
        });

        return NextResponse.json({
          error: `Attendance limit reached! The teacher set a limit of ${limit} students for this session.`,
        }, { status: 400 });
      }
    }

    // 2. Fetch student from database by Roll Number (registrationNumber)
    let student = await prisma.user.findFirst({
      where: {
        role: "STUDENT",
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
        role: true,
        isActive: true,
      },
    });

    const isRegistered =
      !!student &&
      student.role === "STUDENT" &&
      student.isActive &&
      !student.email.startsWith("guest_");

    // If student is not registered in the system, create an unconfirmed guest entry so their roll number is saved for attendance & PDF export
    if (!student) {
      const safeRoll = cleanRollNo.replace(/[^a-zA-Z0-9_-]/g, "_");
      const tempEmail = `guest_${safeRoll.toLowerCase()}_${Date.now()}@temp.iust.ac.in`;
      try {
        student = await prisma.user.create({
          data: {
            firstName: "Guest",
            lastName: cleanRollNo,
            email: tempEmail,
            password: "unregistered_guest_scan",
            role: "GUEST",
            registrationNumber: cleanRollNo,
            department: attendanceSession.class.department || "Computer Science",
            semester: attendanceSession.class.semester || 1,
            isActive: false, // marked as inactive/guest so they never appear in student lists
          },
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            registrationNumber: true,
            department: true,
            semester: true,
            role: true,
            isActive: true,
          },
        });
      } catch {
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
            role: true,
            isActive: true,
          },
        });
        if (!student) {
          return NextResponse.json({
            error: `Unable to record attendance for roll number ${cleanRollNo}. Please try again.`,
          }, { status: 500 });
        }
      }
    }

    // 3. Automatically ensure enrollment in this class ONLY for registered students!
    // Guest attendance must NOT save to the student list!
    if (isRegistered) {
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
    } else {
      // Ensure guest has no studentClass record (clean up any previous stray record)
      await prisma.studentClass.deleteMany({
        where: {
          studentId: student.id,
          classId: attendanceSession.classId,
        },
      }).catch(() => {});
    }

    // 4. Mark attendance for today (set to local midnight)
    const forwardedFor = request.headers.get("x-forwarded-for");
    const ipAddress =
      forwardedFor?.split(",")[0]?.trim() ||
      request.headers.get("x-real-ip") ||
      "unknown";

    const remarksText = isRegistered ? "Registered Student" : "Guest Attendance";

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
        remarks: remarksText,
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
        remarks: remarksText,
        deviceId: typeof deviceId === "string" ? deviceId : null,
        ipAddress,
      },
    });

    const displayName = isRegistered
      ? `${student.firstName} ${student.lastName}`.trim()
      : "-";

    return NextResponse.json({
      success: true,
      attendance,
      isRegistered,
      studentName: displayName,
      rollNumber: student.registrationNumber || cleanRollNo,
      email: isRegistered ? student.email : "-",
      className: attendanceSession.class.name,
      subject: attendanceSession.class.subject,
      section: attendanceSession.class.section,
      semester: attendanceSession.class.semester,
      classRegisteredDate: attendanceSession.class.createdAt
        ? new Date(attendanceSession.class.createdAt).toLocaleDateString("en-IN")
        : "-",
      message: isRegistered
        ? `Attendance marked present for ${displayName}!`
        : `Attendance recorded for Roll Number ${cleanRollNo}!`,
    }, { status: 201 });
  } catch (error: any) {
    console.error("Scan attendance QR error:", error);
    return NextResponse.json({
      error: error?.message || "Internal server error while marking attendance",
    }, { status: 500 });
  }
}
