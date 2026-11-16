import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authConfig } from "@/lib/auth-config";
import prisma from "@/lib/prisma";
import * as XLSX from "xlsx";
import { jsPDF } from "jspdf";

function parseDateBoundary(dateStr?: string | null, isEnd = false): Date | null {
  if (!dateStr || !dateStr.trim()) return null;
  const s = dateStr.trim();

  let year: number, month: number, day: number;
  if (s.includes("-")) {
    const parts = s.split("-").map((p) => parseInt(p, 10));
    if (parts[0] > 1000) {
      [year, month, day] = parts;
    } else {
      [day, month, year] = parts;
    }
  } else if (s.includes("/")) {
    const parts = s.split("/").map((p) => parseInt(p, 10));
    if (parts[0] > 1000) {
      [year, month, day] = parts;
    } else {
      [day, month, year] = parts;
    }
  } else {
    const parsed = new Date(s);
    return isNaN(parsed.getTime()) ? null : parsed;
  }

  if (isNaN(year) || isNaN(month) || isNaN(day)) return null;

  if (isEnd) {
    // End of day in UTC / IST boundary: end of day + 6 hours window
    return new Date(Date.UTC(year, month - 1, day, 23, 59, 59, 999));
  } else {
    // Start of day
    return new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0));
  }
}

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

    const rawStart = body.startDate;
    const rawEnd = body.endDate;

    const startDate = parseDateBoundary(rawStart, false);
    const endDate = parseDateBoundary(rawEnd || rawStart, true);

    const whereCondition: any = {};

    if (startDate && endDate) {
      whereCondition.date = {
        gte: startDate,
        lte: endDate,
      };
    } else if (startDate) {
      whereCondition.date = {
        gte: startDate,
      };
    }

    if (presentOnly) {
      whereCondition.status = "PRESENT";
    }

    // Role-based filtering
    if (classId) {
      whereCondition.classId = classId;
    } else if (userRole === "TEACHER") {
      whereCondition.class = { teacherId: userId };
    } else if (userRole === "HOD" && userDepartment) {
      whereCondition.class = { department: userDepartment };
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

    let classDetails = null;
    if (classId) {
      classDetails = await prisma.class.findUnique({
        where: { id: classId },
        include: {
          teacher: {
            select: { firstName: true, lastName: true },
          },
        },
      });
    }

    const formattedData = attendanceRecords.map((record) => {
      const isGuestOrUnregistered =
        !record.student.firstName ||
        record.student.firstName === "-" ||
        record.student.firstName === "Guest" ||
        record.student.firstName === "Student" ||
        record.student.email.startsWith("guest_") ||
        record.remarks?.toLowerCase().includes("guest") ||
        record.remarks?.toLowerCase().includes("unregistered");

      const studentName = isGuestOrUnregistered
        ? `Guest (${record.student.registrationNumber || "Student"})`
        : `${record.student.firstName} ${record.student.lastName}`.trim();

      return {
        Date: new Date(record.date).toLocaleDateString("en-IN"),
        "Student Name": studentName,
        "Roll Number": record.student.registrationNumber || "-",
        Email: isGuestOrUnregistered ? "-" : record.student.email,
        Class: record.class.name,
        Semester: record.class.semester != null ? String(record.class.semester) : "-",
        "Registered Date": record.class.createdAt
          ? new Date(record.class.createdAt).toLocaleDateString("en-IN")
          : "-",
        Subject: record.class.subject,
        Status: record.status,
        Method: record.method,
        Remarks: record.remarks || (isGuestOrUnregistered ? "Guest Attendance" : "-"),
      };
    });

    if (format === "pdf") {
      return generatePDF(formattedData, classDetails, rawStart || rawEnd);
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
  const ws = XLSX.utils.json_to_sheet(
    data.length > 0
      ? data
      : [
          {
            Date: "-",
            "Student Name": "-",
            "Roll Number": "-",
            Email: "-",
            Class: "-",
            Semester: "-",
            "Registered Date": "-",
            Subject: "-",
            Status: "-",
            Method: "-",
            Remarks: "-",
          },
        ]
  );
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Attendance");

  ws["!cols"] = [
    { wch: 14 },
    { wch: 22 },
    { wch: 18 },
    { wch: 26 },
    { wch: 16 },
    { wch: 10 },
    { wch: 16 },
    { wch: 18 },
    { wch: 12 },
    { wch: 12 },
    { wch: 20 },
  ];

  const buffer = XLSX.write(wb, { bookType: "xlsx", type: "buffer" });
  return new NextResponse(buffer, {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="attendance_report_${new Date().toISOString().split("T")[0]}.xlsx"`,
    },
  });
}

function generatePDF(data: any[], classInfo?: any, dateStr?: string) {
  const doc = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  let yPosition = 13;

  // Header Title
  doc.setFontSize(15);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(30, 41, 59);
  doc.text("Attendance Report", pageWidth / 2, yPosition, { align: "center" });

  yPosition += 6;
  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(71, 85, 105);
  doc.text("Islamic University of Science and Technology - Department of Computer Science", pageWidth / 2, yPosition, { align: "center" });

  if (classInfo) {
    yPosition += 5.5;
    doc.setFontSize(9);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(37, 99, 235);
    const semText = classInfo.semester ? `Sem ${classInfo.semester}` : "";
    const teacherName = classInfo.teacher ? `${classInfo.teacher.firstName} ${classInfo.teacher.lastName}` : "";
    const infoLine = [
      `Course / Class: ${classInfo.name}`,
      `Subject: ${classInfo.subject}`,
      semText,
      teacherName ? `Teacher: ${teacherName}` : "",
      dateStr ? `Date: ${dateStr}` : `Date: ${new Date().toLocaleDateString("en-IN")}`,
    ].filter(Boolean).join("   |   ");
    doc.text(infoLine, pageWidth / 2, yPosition, { align: "center" });
  }

  yPosition += 6;
  doc.setFontSize(8.5);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(100, 116, 139);
  doc.text(`Generated on: ${new Date().toLocaleDateString("en-IN")}`, 14, yPosition);
  doc.text(`Total Present: ${data.length}`, pageWidth - 14, yPosition, { align: "right" });

  yPosition += 5;

  const columns = [
    "Date",
    "Student Name",
    "Roll No",
    "Class",
    "Sem",
    "Subject",
    "Reg. Date",
    "Status",
    "Method",
  ];

  const colWidths = [26, 42, 28, 30, 16, 42, 26, 22, 20];
  const totalWidth = colWidths.reduce((a, b) => a + b, 0);
  const cellHeight = 8;
  const startX = 14;

  const drawHeader = (y: number) => {
    // Header background (single rectangle)
    doc.setFillColor(37, 99, 235);
    doc.rect(startX, y, totalWidth, cellHeight, "F");

    // Header text
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(255, 255, 255);

    let currentX = startX;
    columns.forEach((col, idx) => {
      doc.text(col, currentX + 3, y + 5.2);
      currentX += colWidths[idx];
    });
  };

  drawHeader(yPosition);
  yPosition += cellHeight;

  if (data.length === 0) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(100, 116, 139);
    doc.text("No attendance records found for the selected criteria.", 14, yPosition + 10);
  } else {
    data.forEach((item, rowIdx) => {
      if (yPosition + cellHeight > pageHeight - 12) {
        doc.addPage();
        yPosition = 15;
        drawHeader(yPosition);
        yPosition += cellHeight;
      }

      // Alternating row background
      if (rowIdx % 2 === 0) {
        doc.setFillColor(248, 250, 252);
        doc.rect(startX, yPosition, totalWidth, cellHeight, "F");
      }

      // Row bottom border
      doc.setDrawColor(226, 232, 240);
      doc.line(startX, yPosition + cellHeight, startX + totalWidth, yPosition + cellHeight);

      const rowData = [
        String(item.Date || "-"),
        String(item["Student Name"] || "-"),
        String(item["Roll Number"] || "-"),
        String(item.Class || "-"),
        String(item.Semester || "-"),
        String(item.Subject || "-"),
        String(item["Registered Date"] || "-"),
        String(item.Status || "-"),
        String(item.Method || "-"),
      ];

      let cX = startX;
      rowData.forEach((val, idx) => {
        // Vertical divider line
        doc.line(cX + colWidths[idx], yPosition, cX + colWidths[idx], yPosition + cellHeight);

        // Text styling
        if (idx === 7 && val === "PRESENT") {
          doc.setTextColor(16, 185, 129); // Emerald Green
          doc.setFont("helvetica", "bold");
        } else if (idx === 7 && val === "ABSENT") {
          doc.setTextColor(239, 68, 68); // Red
          doc.setFont("helvetica", "bold");
        } else {
          doc.setTextColor(30, 41, 59); // Slate 800
          doc.setFont("helvetica", "normal");
        }

        doc.setFontSize(8);
        const maxW = colWidths[idx] - 4;
        const textToDraw = doc.splitTextToSize(val, maxW)[0] || "";
        doc.text(textToDraw, cX + 2.5, yPosition + 5.2);
        cX += colWidths[idx];
      });

      yPosition += cellHeight;
    });
  }

  const pdfBuffer = Buffer.from(doc.output("arraybuffer"));
  return new NextResponse(pdfBuffer, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="attendance_report_${new Date().toISOString().split("T")[0]}.pdf"`,
    },
  });
}
