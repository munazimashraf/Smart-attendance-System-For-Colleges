import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { generateDynamicQrPayload, QR_INTERVAL_MS, getSessionLimit } from "@/lib/dynamic-qr";
import { finalizeSessionAttendance } from "@/lib/attendance-finalize";

export const dynamic = "force-dynamic";

/**
 * GET /api/attendance/session/token?classId=...
 * Returns a time-signed rolling QR payload that rotates every 5 seconds.
 * Also checks if the max student limit has been reached.
 */
export async function GET(request: NextRequest) {
  try {
    const session = await auth() as { user?: { id?: string; role?: string } } | null;
    const user = session?.user;
    if (!user?.id || !["TEACHER", "HOD", "ADMIN"].includes(user.role || "")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const classId = searchParams.get("classId");

    if (!classId) {
      return NextResponse.json({ error: "classId is required" }, { status: 400 });
    }

    // Find active session for this class
    const attendanceSession = await prisma.attendanceSession.findFirst({
      where: {
        classId,
        active: true,
        expiresAt: { gt: new Date() },
      },
      select: {
        id: true,
        token: true,
        expiresAt: true,
      },
    });

    if (!attendanceSession) {
      return NextResponse.json({ active: false, error: "No active session found" }, { status: 404 });
    }

    // Check student count limit if configured
    const limit = getSessionLimit(attendanceSession.token);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const presentCount = await prisma.attendance.count({
      where: {
        classId,
        date: today,
        status: "PRESENT",
      },
    });

    if (limit !== null && limit > 0 && presentCount >= limit) {
      // Auto-deactivate session because limit is reached
      await prisma.attendanceSession.update({
        where: { id: attendanceSession.id },
        data: { active: false },
      });
      await finalizeSessionAttendance(classId, today);

      return NextResponse.json({
        active: false,
        limitReached: true,
        maxStudents: limit,
        presentCount,
        message: `Limit reached (${presentCount}/${limit} students marked). QR deactivated and remaining students marked absent.`,
      });
    }

    const now = Date.now();
    const dynamicCode = generateDynamicQrPayload(attendanceSession.token, now);
    const msIntoCurrentWindow = now % QR_INTERVAL_MS;
    const msUntilNextWindow = QR_INTERVAL_MS - msIntoCurrentWindow;

    return NextResponse.json({
      active: true,
      code: dynamicCode,
      intervalMs: QR_INTERVAL_MS,
      expiresInMs: msUntilNextWindow,
      maxStudents: limit,
      presentCount,
      sessionExpiresAt: attendanceSession.expiresAt,
    });
  } catch (error: any) {
    console.error("Get dynamic QR code error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
