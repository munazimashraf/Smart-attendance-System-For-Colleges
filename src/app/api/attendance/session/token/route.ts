import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { generateDynamicQrPayload, QR_INTERVAL_MS } from "@/lib/dynamic-qr";

export const dynamic = "force-dynamic";

/**
 * GET /api/attendance/session/token?classId=...
 * Returns a time-signed rolling QR payload that rotates every 2 seconds.
 * Only authenticated teaching staff (or session creator) can fetch the dynamic code.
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

    const now = Date.now();
    const dynamicCode = generateDynamicQrPayload(attendanceSession.token, now);
    const msIntoCurrentWindow = now % QR_INTERVAL_MS;
    const msUntilNextWindow = QR_INTERVAL_MS - msIntoCurrentWindow;

    return NextResponse.json({
      active: true,
      code: dynamicCode,
      intervalMs: QR_INTERVAL_MS,
      expiresInMs: msUntilNextWindow,
      sessionExpiresAt: attendanceSession.expiresAt,
    });
  } catch (error: any) {
    console.error("Get dynamic QR code error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
