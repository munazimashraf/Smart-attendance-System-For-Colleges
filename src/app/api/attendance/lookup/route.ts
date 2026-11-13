import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export const dynamic = "force-dynamic";

// GET /api/attendance/lookup?rollNumber=...
// Looks up if roll number exists in registered students to autofill name in scanner UI
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const rollNumber = searchParams.get("rollNumber");

    if (!rollNumber || !rollNumber.trim()) {
      return NextResponse.json({ found: false });
    }

    const cleanRollNo = rollNumber.trim();

    const student = await prisma.user.findFirst({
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
      },
    });

    if (!student) {
      return NextResponse.json({
        found: false,
        rollNumber: cleanRollNo,
      });
    }

    return NextResponse.json({
      found: true,
      student: {
        id: student.id,
        name: `${student.firstName} ${student.lastName}`.trim(),
        rollNumber: student.registrationNumber || cleanRollNo,
        email: student.email,
        department: student.department,
        semester: student.semester,
      },
    });
  } catch (error: any) {
    console.error("Roll number lookup error:", error);
    return NextResponse.json({ found: false, error: error?.message }, { status: 500 });
  }
}
