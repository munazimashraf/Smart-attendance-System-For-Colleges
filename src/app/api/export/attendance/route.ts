import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authConfig } from "@/lib/auth-config";
import prisma from "@/lib/prisma";
import * as XLSX from "xlsx";
// jsPDF is imported dynamically inside generatePDF to avoid browser-global issues in serverless

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authConfig);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userRole = (session.user as any).role;
    const userDepartment = (session.user as any).department;
    const userId = session.user.id;

    const { startDate, endDate: rawEndDate, classId, format, presentOnly } = await request.json();

    // Treat empty string as no end date
    const endDate = rawEndDate && rawEndDate.trim() !== "" ? rawEndDate.trim() : null;
    const effectiveStart = startDate ? startDate.trim() : null;

    // Build query based on role
    let whereCondition: any = {};

    if (effectiveStart) {
      // Parse as IST midnight to avoid UTC offset issues
      const start = new Date(`${effectiveStart}T00:00:00+05:30`);
      const end = endDate
        ? new Date(`${endDate}T23:59:59+05:30`)
        : new Date(`${effectiveStart}T23:59:59+05:30`);
      whereCondition.date = { gte: start, lte: end };
    }

    if (classId) {
      whereCondition.classId = classId;
    }
    if (presentOnly) {
      whereCondition.status = "PRESENT";
    }

    // Role-based filtering
    if (userRole === "TEACHER") {
      // Use AND to safely combine classId with teacherId check
      if (classId) {
        whereCondition.AND = [
          { classId: classId },
          { class: { teacherId: userId } },
        ];
        delete whereCondition.classId;
      } else {
        whereCondition.class = { teacherId: userId };
      }
    } else if (userRole === "HOD") {
      whereCondition.class = { department: userDepartment };
    }

    const attendanceRecords = await prisma.attendance.findMany({
      where: whereCondition,
      include: {
        student: { select: { id: true, firstName: true, lastName: true, email: true, registrationNumber: true } },
        class: { select: { id: true, name: true, subject: true, semester: true, createdAt: true } },
      },
      orderBy: [{ date: "desc" }, { student: { firstName: "asc" } }],
    });

    // Format data
    const formattedData = attendanceRecords.map((record) => ({
      Date: new Date(record.date).toLocaleDateString(),
      "Student Name": `${record.student.firstName} ${record.student.lastName}`,
      "Roll Number": record.student.registrationNumber || "-",
      Email: record.student.email,
      Class: record.class.name,
      Semester: record.class.semester?.toString() || "-",
      "Registered Date": record.class.createdAt ? new Date(record.class.createdAt).toLocaleDateString() : "-",
      Subject: record.class.subject,
      Status: record.status,
      Method: record.method,
      Remarks: record.remarks || "-",
    }));

    if (format === "pdf") {
      return await generatePDF(formattedData);
    } else {
      return generateExcel(formattedData);
    }
  } catch (error: any) {
    console.error("Export attendance error:", error);
    return NextResponse.json(
      { error: "Failed to export attendance", detail: error?.message || String(error) },
      { status: 500 }
    );
  }
}

function generateExcel(data: any[]) {
  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Attendance");

  // Style header row
  const range = XLSX.utils.decode_range(ws["!ref"] || "A1");
  for (let C = range.s.c; C <= range.e.c; ++C) {
    const address = XLSX.utils.encode_col(C) + "1";
    ws[address].fill = { fgColor: { rgb: "4F46E5" } };
    ws[address].font = { bold: true, color: { rgb: "FFFFFF" } };
  }

  // Set column widths
  ws["!cols"] = [
    { wch: 12 },
    { wch: 20 },
    { wch: 25 },
    { wch: 15 },
    { wch: 15 },
    { wch: 12 },
    { wch: 12 },
    { wch: 12 },
    { wch: 15 },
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

async function generatePDF(data: any[]) {
  const { default: jsPDF } = await import("jspdf");
  const doc = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  let yPosition = 15;

  // Title
  doc.setFontSize(16);
  doc.setFont("helvetica", "bold");
  doc.text("Attendance Report", pageWidth / 2, yPosition, { align: "center" });

  yPosition += 10;
  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.text(`Generated on: ${new Date().toLocaleDateString()}`, 15, yPosition);

  yPosition += 10;

  // Table data
  const columns = [
    "Date",
    "Student Name",
    "Roll Number",
    "Email",
    "Class",
    "Semester",
    "Subject",
    "Registered Date",
    "Status",
    "Method",
    "Remarks",
  ];

  const rows = data.map((item) => [
    item.Date,
    item["Student Name"],
    item["Roll Number"],
    item.Email,
    item.Class,
    item.Semester,
    item["Registered Date"],
    item.Subject,
    item.Status,
    item.Method,
    item.Remarks,
  ]);

  // Simple table without autotable
  const cellWidth = (pageWidth - 20) / columns.length;
  const cellHeight = 7;

  // Header
  doc.setFont("helvetica", "bold");
  doc.setFillColor(79, 70, 229);
  doc.setTextColor(255, 255, 255);

  columns.forEach((col, idx) => {
    doc.rect(15 + idx * cellWidth, yPosition, cellWidth, cellHeight, "F");
    doc.text(col, 15 + idx * cellWidth + 1, yPosition + 5, { maxWidth: cellWidth - 2 });
  });

  yPosition += cellHeight;
  doc.setTextColor(0, 0, 0);

  // Rows
  rows.forEach((row, rowIdx) => {
    if (yPosition + cellHeight > pageHeight - 10) {
      doc.addPage();
      yPosition = 15;
    }

    row.forEach((cell, colIdx) => {
      if (rowIdx % 2 === 0) {
        doc.setFillColor(240, 240, 240);
      }
      doc.rect(15 + colIdx * cellWidth, yPosition, cellWidth, cellHeight, "F");
      doc.setFontSize(8);
      doc.text(String(cell).substring(0, 20), 15 + colIdx * cellWidth + 1, yPosition + 5, {
        maxWidth: cellWidth - 2,
      });
    });
    yPosition += cellHeight;
  });

  const pdfBuffer = Buffer.from(doc.output("arraybuffer"));
  return new NextResponse(pdfBuffer, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="attendance_${new Date().toISOString().split("T")[0]}.pdf"`,
    },
  });
}
