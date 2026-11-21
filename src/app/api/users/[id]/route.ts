import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import bcrypt from "bcrypt";

export const dynamic = "force-dynamic";

// Delete a user
export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    const role = (session?.user as any)?.role;
    
    // Admin or HOD can manage users
    if (role !== "ADMIN" && role !== "HOD") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { id } = await params;

    // Delete in cascade - delete all related records first
    try {
      // Delete attendance records
      await prisma.attendance.deleteMany({
        where: { studentId: id },
      });

      // Delete leave requests
      await prisma.leave.deleteMany({
        where: { studentId: id },
      });

      // Delete student class enrollments
      await prisma.studentClass.deleteMany({
        where: { studentId: id },
      });

      // If teacher, delete their classes
      await prisma.class.deleteMany({
        where: { teacherId: id },
      });

      // Delete the user
      await prisma.user.delete({
        where: { id },
      });

      return NextResponse.json({ message: "User deleted successfully" });
    } catch (cascadeError) {
      console.error("Cascade delete error:", cascadeError);
      return NextResponse.json(
        { error: "Failed to delete user. Please try removing associated data first." },
        { status: 400 }
      );
    }
  } catch (error) {
    console.error("Delete user error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

// Update a user & their class/course allotments
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    const role = (session?.user as any)?.role;
    
    if (role !== "ADMIN" && role !== "HOD") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { id } = await params;
    const body = await request.json();
    
    // Extract editable fields
    const {
      firstName,
      lastName,
      email,
      department,
      subject,
      semester,
      registrationNumber,
      phone,
      role: newRole,
      password,
      assignedClassIds, // array of class IDs
      assignedCourseName, // string course name
    } = body;

    const updateData: any = {};
    if (firstName !== undefined) updateData.firstName = firstName;
    if (lastName !== undefined) updateData.lastName = lastName;
    if (email !== undefined) updateData.email = email;
    if (department !== undefined) updateData.department = department;
    if (subject !== undefined) updateData.subject = subject || null;
    if (semester !== undefined) updateData.semester = semester ? Number(semester) : null;
    if (registrationNumber !== undefined) updateData.registrationNumber = registrationNumber ? registrationNumber.trim() : null;
    if (phone !== undefined) updateData.phone = phone ? phone.trim() : null;
    if (newRole && ["STUDENT", "TEACHER", "ADMIN", "HOD"].includes(newRole)) {
      updateData.role = newRole;
    }

    // Set/Reset password
    if (password && typeof password === "string" && password.trim().length > 0) {
      updateData.password = await bcrypt.hash(password.trim(), 10);
    }

    // Update user record
    const updatedUserBase = await prisma.user.update({
      where: { id },
      data: updateData,
    });

    const isTeacher = (updateData.role || updatedUserBase.role) === "TEACHER";

    // Handle class allotments
    if (isTeacher && Array.isArray(assignedClassIds)) {
      // Find fallback admin
      const sessionUserId = (session?.user as any)?.id;
      const fallbackAdmin =
        (sessionUserId ? await prisma.user.findUnique({ where: { id: sessionUserId } }) : null) ||
        (await prisma.user.findFirst({ where: { role: { in: ["ADMIN", "HOD"] } } }));
      const fallbackAdminId = fallbackAdmin?.id || id;

      // Currently assigned teacher classes
      const currentTeacherClasses = await prisma.class.findMany({
        where: { teacherId: id },
        select: { id: true },
      });
      const currentClassIds = new Set(currentTeacherClasses.map((c) => c.id));
      const targetClassIds = new Set(assignedClassIds as string[]);

      // Unassign / remove classes from this teacher
      const toRemove = [...currentClassIds].filter((cid) => !targetClassIds.has(cid));
      if (toRemove.length > 0 && fallbackAdminId !== id) {
        await prisma.class.updateMany({
          where: { id: { in: toRemove } },
          data: { teacherId: fallbackAdminId },
        });
        await prisma.timetable.updateMany({
          where: { classId: { in: toRemove } },
          data: { teacherId: fallbackAdminId },
        });
      }

      // Add newly allotted classes to this teacher
      const toAdd = [...targetClassIds].filter((cid) => !currentClassIds.has(cid));
      if (toAdd.length > 0) {
        await prisma.class.updateMany({
          where: { id: { in: toAdd } },
          data: { teacherId: id },
        });
        await prisma.timetable.updateMany({
          where: { classId: { in: toAdd } },
          data: { teacherId: id },
        });
      }
    } else if (Array.isArray(assignedClassIds)) {
      // Synchronize student class enrollments
      await prisma.studentClass.deleteMany({
        where: { studentId: id },
      });
      if (assignedClassIds.length > 0) {
        const uniqueIds = Array.from(new Set(assignedClassIds)) as string[];
        await prisma.studentClass.createMany({
          data: uniqueIds.map((cid) => ({
            studentId: id,
            classId: cid,
          })),
        });
      }
    } else if (assignedCourseName && typeof assignedCourseName === "string") {
      // Find all classes associated with this course name
      const courseClasses = await prisma.class.findMany({
        where: { name: assignedCourseName },
        select: { id: true },
      });
      if (courseClasses.length > 0) {
        for (const cls of courseClasses) {
          await prisma.studentClass.upsert({
            where: {
              studentId_classId: {
                studentId: id,
                classId: cls.id,
              },
            },
            create: {
              studentId: id,
              classId: cls.id,
            },
            update: {},
          });
        }
      }
    }

    // Return the updated user with full allotment details
    const updatedUser = await prisma.user.findUnique({
      where: { id },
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
    });

    return NextResponse.json(updatedUser);
  } catch (error: any) {
    console.error("Update user error:", error);
    if (error.code === "P2002") {
      return NextResponse.json(
        { error: "Email or Roll Number is already registered to another user." },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
