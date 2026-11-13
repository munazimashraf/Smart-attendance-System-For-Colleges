import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const subject = searchParams.get("subject");
    const courseName = searchParams.get("courseName");
    const semester = searchParams.get("semester");
    const type = searchParams.get("type");
    const difficulty = searchParams.get("difficulty");
    const q = searchParams.get("q");

    const where: any = {};

    if (subject && subject !== "ALL") {
      where.subject = { contains: subject, mode: "insensitive" };
    }

    if (courseName && courseName !== "ALL") {
      where.courseName = { contains: courseName, mode: "insensitive" };
    }

    if (semester && semester !== "ALL") {
      where.semester = Number(semester);
    }

    if (type && type !== "ALL") {
      where.type = type;
    }

    if (difficulty && difficulty !== "ALL") {
      where.difficulty = difficulty;
    }

    if (q && q.trim()) {
      where.OR = [
        { question: { contains: q.trim(), mode: "insensitive" } },
        { topic: { contains: q.trim(), mode: "insensitive" } },
        { subject: { contains: q.trim(), mode: "insensitive" } },
        { answer: { contains: q.trim(), mode: "insensitive" } },
      ];
    }

    const [questions, classes] = await Promise.all([
      prisma.question.findMany({
        where,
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
        orderBy: { createdAt: "desc" },
      }),
      prisma.class.findMany({
        select: {
          subject: true,
          name: true,
          semester: true,
        },
        distinct: ["subject", "name"],
      }),
    ]);

    const distinctSubjects = Array.from(new Set(classes.map((c) => c.subject))).sort();
    const distinctCourses = Array.from(new Set(classes.map((c) => c.name))).sort();

    return NextResponse.json({
      questions,
      availableSubjects: distinctSubjects,
      availableCourses: distinctCourses,
    });
  } catch (error: any) {
    console.error("Fetch questions error:", error);
    return NextResponse.json(
      { error: "Failed to fetch question bank" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    const user = session?.user as any;
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Teachers, Admins, and HODs can contribute questions
    if (!["TEACHER", "ADMIN", "HOD"].includes(user.role)) {
      return NextResponse.json(
        { error: "Forbidden: Only faculty members and administrators can add questions." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const {
      subject,
      courseName = "MCA / MIT",
      semester = 1,
      topic,
      question,
      type = "Short Answer",
      difficulty = "Medium",
      marks = 5,
      options,
      answer,
      fileUrl,
      fileName,
    } = body;

    if (!subject || !subject.trim()) {
      return NextResponse.json({ error: "Subject is required" }, { status: 400 });
    }

    if (!question || !question.trim()) {
      return NextResponse.json({ error: "Question content is required" }, { status: 400 });
    }

    const newQuestion = await prisma.question.create({
      data: {
        subject: subject.trim(),
        courseName: courseName.trim(),
        semester: Number(semester) || 1,
        topic: topic?.trim() || null,
        question: question.trim(),
        type,
        difficulty,
        marks: Number(marks) || 5,
        options: options?.trim() || null,
        answer: answer?.trim() || null,
        fileUrl: fileUrl || null,
        fileName: fileName?.trim() || null,
        authorId: user.id,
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
      message: "Question successfully published to the question bank!",
      question: newQuestion,
    });
  } catch (error: any) {
    console.error("Create question error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to create question" },
      { status: 500 }
    );
  }
}
