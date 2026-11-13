import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    const user = session?.user as any;
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;

    const existing = await prisma.question.findUnique({
      where: { id },
    });

    if (!existing) {
      return NextResponse.json({ error: "Question not found" }, { status: 404 });
    }

    // Only the author or Admin/HOD can delete
    const isAuthor = existing.authorId === user.id;
    const isAdmin = ["ADMIN", "HOD"].includes(user.role);

    if (!isAuthor && !isAdmin) {
      return NextResponse.json(
        { error: "Forbidden: You can only delete your own questions." },
        { status: 403 }
      );
    }

    await prisma.question.delete({
      where: { id },
    });

    return NextResponse.json({
      success: true,
      message: "Question deleted successfully.",
    });
  } catch (error: any) {
    console.error("Delete question error:", error);
    return NextResponse.json(
      { error: "Failed to delete question" },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    const user = session?.user as any;
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const body = await request.json();

    const existing = await prisma.question.findUnique({
      where: { id },
    });

    if (!existing) {
      return NextResponse.json({ error: "Question not found" }, { status: 404 });
    }

    const isAuthor = existing.authorId === user.id;
    const isAdmin = ["ADMIN", "HOD"].includes(user.role);

    if (!isAuthor && !isAdmin) {
      return NextResponse.json(
        { error: "Forbidden: You can only edit your own questions." },
        { status: 403 }
      );
    }

    const updated = await prisma.question.update({
      where: { id },
      data: {
        subject: body.subject?.trim() || existing.subject,
        courseName: body.courseName?.trim() || existing.courseName,
        semester: body.semester !== undefined ? Number(body.semester) : existing.semester,
        topic: body.topic !== undefined ? body.topic?.trim() || null : existing.topic,
        question: body.question?.trim() || existing.question,
        type: body.type || existing.type,
        difficulty: body.difficulty || existing.difficulty,
        marks: body.marks !== undefined ? Number(body.marks) : existing.marks,
        options: body.options !== undefined ? body.options?.trim() || null : existing.options,
        answer: body.answer !== undefined ? body.answer?.trim() || null : existing.answer,
        fileUrl: body.fileUrl !== undefined ? body.fileUrl : existing.fileUrl,
        fileName: body.fileName !== undefined ? body.fileName : existing.fileName,
      },
      include: {
        author: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            role: true,
          },
        },
      },
    });

    return NextResponse.json({
      success: true,
      message: "Question updated successfully.",
      question: updated,
    });
  } catch (error: any) {
    console.error("Update question error:", error);
    return NextResponse.json(
      { error: "Failed to update question" },
      { status: 500 }
    );
  }
}
