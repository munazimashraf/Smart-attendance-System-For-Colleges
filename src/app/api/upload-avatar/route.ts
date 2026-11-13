import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authConfig } from "@/lib/auth-config";
import prisma from "@/lib/prisma";
import { writeFile, mkdir } from "fs/promises";
import { join } from "path";
import { randomBytes } from "crypto";

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authConfig);

    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const formData = await request.formData();
    const file = formData.get("file") as File;

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    if (!file.type.startsWith("image/")) {
      return NextResponse.json({ error: "File must be an image" }, { status: 400 });
    }

    if (file.size > 5 * 1024 * 1024) {
      return NextResponse.json({ error: "File size must be less than 5MB" }, { status: 400 });
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    let avatarUrl = "";

    // Try saving to filesystem (works on local / persistent servers)
    try {
      const uploadsDir = join(process.cwd(), "public", "avatars");
      await mkdir(uploadsDir, { recursive: true });
      const filename = `${session.user.id}-${randomBytes(8).toString("hex")}-${Date.now()}${file.name.substring(file.name.lastIndexOf("."))}`;
      const filepath = join(uploadsDir, filename);
      await writeFile(filepath, buffer);
      avatarUrl = `/avatars/${filename}`;
    } catch {
      // Fallback for Vercel/serverless read-only filesystem: Store as base64 data URL
      const base64 = buffer.toString("base64");
      avatarUrl = `data:${file.type};base64,${base64}`;
    }

    // Update user's avatar URL in database
    await prisma.user.update({
      where: { id: session.user.id },
      data: { avatar: avatarUrl },
    });

    return NextResponse.json({
      url: avatarUrl,
      message: "Avatar updated successfully",
    });
  } catch (error: any) {
    console.error("Avatar upload error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to upload avatar" },
      { status: 500 }
    );
  }
}
