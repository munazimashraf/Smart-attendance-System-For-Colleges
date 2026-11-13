import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authConfig } from "@/lib/auth-config";
import prisma from "@/lib/prisma";
import * as XLSX from "xlsx";

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authConfig);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userRole = (session.user as any).role;
    const userDepartment = (session.user as any).department;
    const userId = session.user.id;

    const body = await request.json();
    const { classId, format, presentOnly } = body;

    // Treat empty string as null for dates
    const startDate: string | null = body.startDate && body.startDate.trim() !== "" ? body.startDate.trim() : null;
    const endDate: string | null = body.endDate && body.endDate.trim() !== "" ? body.endDate.trim() : null;

    // Build date filter using IST timezone (+05:30)
    const dateFilter: any = {};
    if (startDate) {
      dateFilter.gte = new Date(startDate + "T00:00:00+05:30");
      dateFilter.lte = endDate
        ? new Date(endDate + "T23:59:59+05:30")
        : new Date(startDate + "T23:59:59+05:30");
    }

    // Build where clause
    const whereCondition: any = {};
    if (Object.keys(dateFilter).length > 0) {
      whereCondition.date = dateFilter;
    }
    if (presentOnly) {
      whereCondition.status = "PRESENT";
    }

    // Role-based filtering
    if (userRole === "TEACHER") {
      if (classId) {
        whereCondition.AND = [
          { classId },
          { class: { teacherId: userId } },
        ];
      } else {
        whereCondition.class = { teacherId: userId };
      }
    } else {
      if (classId) {
        whereCondition.classId = classId;
      }
      if (userRole === "HOD" && userDepartment) {
        whereCondition.class = { department: userDepartment };
      }
    }

    const attendanceRecords = await prisma.attendance.findMany({
      where: whereCondition,
      include: {
        student: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            registrationNumber: true,
          },
        },
        class: {
          select: {
            id: true,
            name: true,
            subject: true,
            semester: true,
            createdAt: true,
          },
        },
      },
      orderBy: [{ date: "desc" }, { student: { firstName: "asc" } }],
    });

    // Format data
    const formattedData = attendanceRecords.map((record) => ({
      Date: new Date(record.date).toLocaleDateString("en-IN"),
      "Student Name": `${record.student.firstName} ${record.student.lastName}`,
      "Roll Number": record.student.registrationNumber || "-",
      Email: record.student.email,
      Class: record.class.name,
      Semester: record.class.semester != null ? String(record.class.semester) : "-",
      "Registered Date": record.class.createdAt
        ? new Date(record.class.createdAt).toLocaleDateString("en-IN")
        : "-",
      Subject: record.class.subject,
      Status: record.status,
      Method: record.method,
      Remarks: record.remarks || "-",
    }));

    if (format === "pdf") {
      return generatePDF(formattedData);
    }
    return generateExcel(formattedData);
  } catch (error: any) {
    console.error("Export attendance error:", error);
    return NextResponse.json(
      { error: "Failed to export attendance", detail: error?.message ?? String(error) },
      { status: 500 }
    );
  }
}

function generateExcel(data: any[]) {
  const ws = XLSX.utils.json_to_sheet(data.length > 0 ? data : [{}]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Attendance");

  // Set column widths
  ws["!cols"] = [
    { wch: 14 }, // Date
    { wch: 22 }, // Student Name
    { wch: 16 }, // Roll Number
    { wch: 26 }, // Email
    { wch: 16 }, // Class
    { wch: 10 }, // Semester
    { wch: 16 }, // Registered Date
    { wch: 18 }, // Subject
    { wch: 10 }, // Status
    { wch: 10 }, // Method
    { wch: 20 }, // Remarks
  ];

  const buffer = XLSX.write(wb, { bookType: "xlsx", type: "array" });
  return new NextResponse(buffer, {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="attendance_${new Date().toISOString().split("T")[0]}.xlsx"`,
    },
  });
}

function generatePDF(data: any[]) {
  // Simple CSV-based fallback when no PDF library is available server-side
  const headers = [
    "Date", "Student Name", "Roll Number", "Email", "Class",
    "Semester", "Registered Date", "Subject", "Status", "Method", "Remarks",
  ];
  const rows = data.map((item) =>
    headers.map((h) => `"${String(item[h] ?? "").replace(/"/g, '""')}"`).join(",")
  );
  const csv = [headers.join(","), ...rows].join("\n");
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv",
      "Content-Disposition": `attachment; filename="attendance_${new Date().toISOString().split("T")[0]}.csv"`,
    },
  });
}
