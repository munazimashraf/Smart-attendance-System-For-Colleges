import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    const role = (session?.user as any)?.role;
    
    // Only ADMIN or HOD can manage users
    if (role !== "ADMIN" && role !== "HOD") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const filterRole = searchParams.get("role");

    const whereClause: any = {};
    if (filterRole) {
      whereClause.role = filterRole;
    }

    const users = await prisma.user.findMany({
      where: whereClause,
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        department: true,
        subject: true,
        semester: true,
        role: true,
        registrationNumber: true,
        phone: true,
        createdAt: true,
        studentClasses: {
          select: {
            class: {
              select: {
                id: true,
                name: true,
                subject: true,
                section: true,
                department: true,
                semester: true,
              },
            },
          },
        },
        teacherClasses: {
          select: {
            id: true,
            name: true,
            subject: true,
            section: true,
            department: true,
            semester: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return NextResponse.json(users);
  } catch (error) {
    console.error("Get users error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
