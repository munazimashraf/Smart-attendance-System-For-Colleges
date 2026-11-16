import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { writeFile, readFile, mkdir, unlink } from "fs/promises";
import { existsSync } from "fs";
import { join } from "path";
import { ALL_COURSE_TIMETABLES } from "@/lib/timetable-data";

export const dynamic = "force-dynamic";

const TIMETABLES_DIR = join(process.cwd(), "public", "timetables");
const METADATA_FILE = join(process.cwd(), "public", "timetables", "timetables.json");

// In-memory fallback in case of serverless read-only filesystem
const memoryStore = new Map<string, {
  url: string;
  fileName: string;
  fileType: string;
  uploadedAt: string;
  uploadedBy: string;
}>();

async function readMetadata(): Promise<Record<string, any>> {
  try {
    if (existsSync(METADATA_FILE)) {
      const data = await readFile(METADATA_FILE, "utf-8");
      const parsed = JSON.parse(data);
      // Merge with memory
      for (const [k, v] of Object.entries(parsed)) {
        memoryStore.set(k, v as any);
      }
      return parsed;
    }
  } catch (err) {
    console.error("Error reading timetables metadata:", err);
  }
  const obj: Record<string, any> = {};
  for (const [k, v] of memoryStore.entries()) {
    obj[k] = v;
  }
  return obj;
}

async function writeMetadata(teacherId: string, record: any) {
  memoryStore.set(teacherId, record);
  try {
    if (!existsSync(TIMETABLES_DIR)) {
      await mkdir(TIMETABLES_DIR, { recursive: true });
    }
    const current = await readMetadata();
    current[teacherId] = record;
    await writeFile(METADATA_FILE, JSON.stringify(current, null, 2), "utf-8");
  } catch (err) {
    console.warn("Could not write timetables metadata file (falling back to memory):", err);
  }
}

async function deleteMetadataRecord(teacherId: string) {
  memoryStore.delete(teacherId);
  try {
    if (existsSync(METADATA_FILE)) {
      const current = await readMetadata();
      delete current[teacherId];
      await writeFile(METADATA_FILE, JSON.stringify(current, null, 2), "utf-8");
    }
  } catch (err) {
    console.warn("Could not delete metadata record:", err);
  }
}

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const requestedTeacherId = searchParams.get("teacherId");
    const currentUserRole = (session.user as any)?.role;
    const currentUserId = (session.user as any)?.id;

    let targetTeacherId = requestedTeacherId;

    if (!targetTeacherId) {
      if (currentUserRole === "TEACHER") {
        targetTeacherId = currentUserId;
      } else {
        // For Admin / HOD when no teacherId is specified: return list of all teachers with timetable status
        const allTeachers = await prisma.user.findMany({
          where: { role: "TEACHER" },
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            department: true,
            subject: true,
            timetableDocUrl: true,
            timetableDocName: true,
            timetableDocType: true,
            timetableDocTime: true,
          },
          orderBy: { firstName: "asc" },
        });

        const metadata = await readMetadata();

        const teachersWithStatus = allTeachers.map((t) => {
          const doc = t.timetableDocUrl
            ? {
                url: t.timetableDocUrl,
                fileName: t.timetableDocName || "timetable.png",
                fileType: t.timetableDocType || "image/png",
                uploadedAt: t.timetableDocTime ? t.timetableDocTime.toISOString() : new Date().toISOString(),
                uploadedBy: `${t.firstName} ${t.lastName}`,
                isDefault: false,
              }
            : metadata[t.id] || null;

          return {
            ...t,
            hasUploadedTimetable: !!doc,
            timetableDoc: doc,
          };
        });

        return NextResponse.json({ teachers: teachersWithStatus });
      }
    }

    if (!targetTeacherId) {
      return NextResponse.json({ error: "Teacher ID required" }, { status: 400 });
    }

    // Role check: Only the teacher themselves, or HOD / ADMIN can view
    if (currentUserRole === "TEACHER" && targetTeacherId !== currentUserId) {
      return NextResponse.json({ error: "Forbidden: You can only view your own timetable" }, { status: 403 });
    }

    const teacher = await prisma.user.findUnique({
      where: { id: targetTeacherId },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        department: true,
        subject: true,
        timetableDocUrl: true,
        timetableDocName: true,
        timetableDocType: true,
        timetableDocTime: true,
      },
    });

    if (!teacher) {
      return NextResponse.json({ error: "Teacher not found" }, { status: 404 });
    }

    // 1. Fetch DB Timetable Slots
    let dbSlots: any[] = [];
    try {
      dbSlots = await prisma.timetable.findMany({
        where: { teacherId: targetTeacherId, isActive: true },
        include: {
          class: {
            select: { id: true, name: true, subject: true, section: true, semester: true },
          },
        },
        orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
      });
    } catch (e) {
      console.error("DB slot fetch error:", e);
    }

    // 2. Fallback matching with official schedule if DB has no slots yet
    const teacherFullName = `${teacher.firstName} ${teacher.lastName}`.trim().toLowerCase();
    const fallbackSlots: any[] = [];

    if (dbSlots.length === 0) {
      for (const courseTt of ALL_COURSE_TIMETABLES) {
        for (const day of courseTt.days) {
          for (const slot of day.slots) {
            if (slot.isLunch) continue;

            const slotItems = slot.isSplit && slot.splitOptions
              ? slot.splitOptions.map((o) => ({ teacher: o.teacher, subject: o.subject, room: o.room }))
              : [{ teacher: slot.teacher, subject: slot.subject, room: slot.room }];

            for (const item of slotItems) {
              if (item.teacher) {
                const cleanT = item.teacher.toLowerCase().replace(/^(dr\.?|prof\.?)\s+/i, "").trim();
                const cleanTeacher = teacherFullName.replace(/^(dr\.?|prof\.?)\s+/i, "").trim();
                if (
                  cleanTeacher.includes(cleanT) ||
                  cleanT.includes(cleanTeacher) ||
                  cleanT.includes(teacher.firstName.toLowerCase().replace(/^(dr\.?|prof\.?)\s+/i, "").trim())
                ) {
                  fallbackSlots.push({
                    course: courseTt.courseName,
                    semester: courseTt.semester,
                    day: day.day,
                    dayName: day.dayName,
                    dayOfWeek: day.dayOfWeek,
                    period: slot.period,
                    subject: item.subject,
                    room: item.room || "R-24 AB-1",
                    isLab: !!slot.isLab,
                  });
                }
              }
            }
          }
        }
      }
    }

    // 3. Document metadata (check database first, fallback to metadata file / memory)
    const metadata = await readMetadata();
    let documentInfo = metadata[targetTeacherId] || null;

    if (teacher && (teacher as any).timetableDocUrl) {
      documentInfo = {
        url: (teacher as any).timetableDocUrl,
        fileName: (teacher as any).timetableDocName || "Teacher_Timetable.jpg",
        fileType: (teacher as any).timetableDocType || "image/jpeg",
        uploadedAt: (teacher as any).timetableDocTime ? (teacher as any).timetableDocTime.toISOString() : new Date().toISOString(),
        uploadedBy: `${teacher.firstName} ${teacher.lastName}`,
        isDefault: false,
      };
    }

    return NextResponse.json({
      teacher,
      dbSlots,
      fallbackSlots,
      document: documentInfo,
    });
  } catch (error: any) {
    console.error("Teacher timetable GET error:", error);
    return NextResponse.json({ error: "Failed to load timetable", detail: error?.message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const currentUserRole = (session.user as any)?.role;
    const currentUserId = (session.user as any)?.id;

    const contentType = request.headers.get("content-type") || "";

    let targetTeacherId = currentUserId;
    let fileBuffer: Buffer | null = null;
    let fileName = "";
    let fileType = "";

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const file = formData.get("file") as File;
      const paramTeacherId = formData.get("teacherId") as string;

      if (paramTeacherId && (currentUserRole === "ADMIN" || currentUserRole === "HOD")) {
        targetTeacherId = paramTeacherId;
      }

      if (!file) {
        return NextResponse.json({ error: "No timetable file provided" }, { status: 400 });
      }

      const allowedTypes = [
        "application/pdf",
        "image/png",
        "image/jpeg",
        "image/jpg",
        "image/webp",
      ];
      if (!allowedTypes.includes(file.type)) {
        return NextResponse.json({ error: "File must be a PDF or Image (PNG, JPG)" }, { status: 400 });
      }

      if (file.size > 15 * 1024 * 1024) {
        return NextResponse.json({ error: "File size must be under 15MB" }, { status: 400 });
      }

      const bytes = await file.arrayBuffer();
      fileBuffer = Buffer.from(bytes);
      fileName = file.name;
      fileType = file.type;
    } else {
      // JSON body (base64)
      const body = await request.json();
      if (body.teacherId && (currentUserRole === "ADMIN" || currentUserRole === "HOD")) {
        targetTeacherId = body.teacherId;
      }
      if (!body.fileData) {
        return NextResponse.json({ error: "No file data provided" }, { status: 400 });
      }
      fileName = body.fileName || "timetable.pdf";
      fileType = body.fileType || "application/pdf";
      fileBuffer = Buffer.from(body.fileData, "base64");
    }

    if (currentUserRole === "TEACHER" && targetTeacherId !== currentUserId) {
      return NextResponse.json({ error: "Forbidden: You can only upload your own timetable" }, { status: 403 });
    }

    if (!fileBuffer) {
      return NextResponse.json({ error: "Invalid file buffer" }, { status: 400 });
    }

    // Save to filesystem if possible (local development backup)
    try {
      if (!existsSync(TIMETABLES_DIR)) {
        await mkdir(TIMETABLES_DIR, { recursive: true });
      }
      const ext = fileName.includes(".") ? fileName.substring(fileName.lastIndexOf(".")) : (fileType.includes("pdf") ? ".pdf" : ".png");
      const diskFilename = `tt-${targetTeacherId}-${Date.now()}${ext}`;
      const filepath = join(TIMETABLES_DIR, diskFilename);
      await writeFile(filepath, fileBuffer);
    } catch {
      // Ephemeral serverless container
    }

    // Always create base64 data URI for guaranteed persistence across Vercel serverless cold starts
    const base64DataUri = `data:${fileType};base64,${fileBuffer.toString("base64")}`;
    const persistentUrl = base64DataUri;

    const record = {
      url: persistentUrl,
      fileName,
      fileType,
      uploadedAt: new Date().toISOString(),
      uploadedBy: `${(session.user as any)?.firstName || ""} (${currentUserRole})`,
      isDefault: false,
    };

    // Save permanently into PostgreSQL database record for this teacher
    try {
      await prisma.user.update({
        where: { id: targetTeacherId },
        data: {
          timetableDocUrl: persistentUrl,
          timetableDocName: fileName,
          timetableDocType: fileType,
          timetableDocTime: new Date(),
        },
      });
    } catch (dbErr) {
      console.warn("Could not save timetable doc to user database record:", dbErr);
    }

    await writeMetadata(targetTeacherId, record);

    return NextResponse.json({
      success: true,
      message: "Timetable uploaded successfully!",
      document: record,
    });
  } catch (error: any) {
    console.error("Timetable upload error:", error);
    return NextResponse.json({ error: "Failed to upload timetable", detail: error?.message }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const requestedTeacherId = searchParams.get("teacherId");
    const currentUserRole = (session.user as any)?.role;
    const currentUserId = (session.user as any)?.id;

    let targetTeacherId = requestedTeacherId || currentUserId;

    if (currentUserRole === "TEACHER" && targetTeacherId !== currentUserId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    // Clear database fields
    try {
      await prisma.user.update({
        where: { id: targetTeacherId },
        data: {
          timetableDocUrl: null,
          timetableDocName: null,
          timetableDocType: null,
          timetableDocTime: null,
        },
      });
    } catch (dbErr) {
      console.warn("Could not clear timetable doc in database:", dbErr);
    }

    const metadata = await readMetadata();
    const existing = metadata[targetTeacherId];

    if (existing?.url && existing.url.startsWith("/timetables/")) {
      try {
        const filepath = join(process.cwd(), "public", existing.url);
        if (existsSync(filepath)) {
          await unlink(filepath);
        }
      } catch (err) {
        console.warn("Could not delete old timetable file from disk:", err);
      }
    }

    await deleteMetadataRecord(targetTeacherId);

    return NextResponse.json({
      success: true,
      message: "Timetable removed successfully",
    });
  } catch (error: any) {
    console.error("Timetable delete error:", error);
    return NextResponse.json({ error: "Failed to delete timetable" }, { status: 500 });
  }
}
