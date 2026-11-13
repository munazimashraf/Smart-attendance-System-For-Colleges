import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import bcrypt from "bcrypt";
import { auth } from "@/lib/auth";

export async function POST(request: NextRequest) {
  try {
    const session = await auth() as { user?: { role?: string } } | null;
    if (session?.user?.role !== "ADMIN" && session?.user?.role !== "HOD") {
      return NextResponse.json({ error: "Only administrators and HODs can add users" }, { status: 403 });
    }

    const { email, password, firstName, lastName, role, department, subject, semester, registrationNumber } =
      await request.json();

    if (!email || !password || !firstName || !lastName || !["STUDENT", "TEACHER"].includes(role)) {
      return NextResponse.json(
        { error: "All fields are required" },
        { status: 400 }
      );
    }

    // Check if user already exists
    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      return NextResponse.json(
        { error: "User already exists" },
        { status: 409 }
      );
    }

    // Check if registration number already exists
    if (registrationNumber) {
      const existingRegNo = await prisma.user.findUnique({
        where: { registrationNumber },
      });

      if (existingRegNo) {
        return NextResponse.json(
          { error: "Registration number already exists" },
          { status: 409 }
        );
      }
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create user
    const user = await prisma.user.create({
      data: {
        email,
        password: hashedPassword,
        firstName,
        lastName,
        role: role || "STUDENT",
        department: department || "Computer Science",
        subject: role === "TEACHER" ? null : subject || null,
        semester: role === "TEACHER" ? null : semester ? Number(semester) : null,
        registrationNumber: registrationNumber || null,
      },
    });

    return NextResponse.json(
      {
        id: user.id,
        email: user.email,
        name: `${user.firstName} ${user.lastName}`,
        role: user.role,
        department: user.department,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Registration error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
