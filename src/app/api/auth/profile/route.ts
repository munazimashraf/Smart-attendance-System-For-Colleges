import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import bcrypt from "bcrypt";

export async function GET(_request: NextRequest) {
  try {
    const session = await auth();

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = (session.user as any).id;

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        department: true,
        phone: true,
        avatar: true,
        registrationNumber: true,
        semester: true,
        createdAt: true,
        lastLogin: true,
      },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    return NextResponse.json(user);
  } catch (error) {
    console.error("Profile fetch error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const session = await auth();
    const userId = (session?.user as any)?.id;

    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const {
      firstName,
      lastName,
      email,
      phone,
      department,
      semester,
      registrationNumber,
      avatar,
      currentPassword,
      newPassword,
    } = body;

    const currentUser = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!currentUser) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const updateData: any = {};

    // 1. Personal Information Updates
    if (typeof firstName === "string" && firstName.trim()) {
      updateData.firstName = firstName.trim();
    }

    if (typeof lastName === "string" && lastName.trim()) {
      updateData.lastName = lastName.trim();
    }

    if (typeof email === "string" && email.trim()) {
      const cleanEmail = email.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return NextResponse.json({ error: "Invalid email format" }, { status: 400 });
      }

      // Check if email already used by someone else
      if (cleanEmail !== currentUser.email.toLowerCase()) {
        const existingEmail = await prisma.user.findFirst({
          where: {
            email: cleanEmail,
            NOT: { id: userId },
          },
        });
        if (existingEmail) {
          return NextResponse.json(
            { error: "This email address is already in use by another account" },
            { status: 400 }
          );
        }
        updateData.email = cleanEmail;
      }
    }

    if (typeof phone === "string") {
      updateData.phone = phone.trim() || null;
    }

    if (typeof department === "string" && department.trim()) {
      updateData.department = department.trim();
    }

    if (semester !== undefined && semester !== null && semester !== "") {
      const semNum = parseInt(semester, 10);
      if (!isNaN(semNum)) updateData.semester = semNum;
    }

    if (typeof registrationNumber === "string") {
      const cleanRoll = registrationNumber.trim();
      if (cleanRoll && cleanRoll !== currentUser.registrationNumber) {
        const existingRoll = await prisma.user.findFirst({
          where: {
            registrationNumber: cleanRoll,
            NOT: { id: userId },
          },
        });
        if (existingRoll) {
          return NextResponse.json(
            { error: "This Roll / Registration Number is already assigned to another student" },
            { status: 400 }
          );
        }
      }
      updateData.registrationNumber = cleanRoll || null;
    }

    if (typeof avatar === "string") {
      updateData.avatar = avatar;
    }

    // 2. Password Change (if requested)
    if (newPassword && typeof newPassword === "string") {
      if (newPassword.length < 6) {
        return NextResponse.json(
          { error: "New password must be at least 6 characters long" },
          { status: 400 }
        );
      }

      // If current password provided, verify it
      if (currentPassword) {
        const isMatch = await bcrypt.compare(currentPassword, currentUser.password);
        if (!isMatch) {
          return NextResponse.json(
            { error: "Current password does not match" },
            { status: 400 }
          );
        }
      }

      updateData.password = await bcrypt.hash(newPassword, 10);
    }

    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: updateData,
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        department: true,
        phone: true,
        avatar: true,
        registrationNumber: true,
        semester: true,
        lastLogin: true,
      },
    });

    return NextResponse.json({
      success: true,
      message: "Profile updated successfully!",
      user: updatedUser,
    });
  } catch (error: any) {
    console.error("Profile update error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to update profile" },
      { status: 500 }
    );
  }
}
