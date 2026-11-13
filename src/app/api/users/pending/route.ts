import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";

export async function GET(_request: NextRequest) {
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
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        registrationNumber: true,
        department: true,
        semester: true,
        phone: true,
        subject: true, // requested course
        createdAt: true,
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return NextResponse.json(pendingStudents);
  } catch (error) {
    console.error("Get pending students error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
