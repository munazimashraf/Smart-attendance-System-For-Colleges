import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authConfig } from "@/lib/auth-config";
import prisma from "@/lib/prisma";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authConfig);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userRole = (session.user as any).role;
    const userDepartment = (session.user as any).department;
    const userId = session.user.id;

    const { classId, department, format } = await request.json();

    // Build query based on role
    let whereCondition: any = {};

    // Role-based filtering
    if (userRole === "TEACHER") {
      whereCondition.studentClasses = {
        some: { class: { teacherId: userId } },
      };
      if (classId) {
        whereCondition.studentClasses = {
          some: { classId },
        };
      }
    } else if (userRole === "HOD") {
      if (classId) {
        whereCondition.studentClasses = {
          some: { classId },
        };
      } else {
        whereCondition.department = userDepartment;
      }
    } else if (userRole === "ADMIN") {
      if (department) {
        whereCondition.department = department;
      }
      if (classId) {
        whereCondition.studentClasses = {
          some: { classId },
        };
      }
    }

    // Only get STUDENT role users
    whereCondition.role = "STUDENT";

    const students = await prisma.user.findMany({
      where: whereCondition,
      include: {
        studentClasses: {
          include: { class: { select: { name: true, subject: true } } },
        },
      },
      orderBy: { firstName: "asc" },
    });

    // Format data
    const formattedData = students.map((student) => ({
      "First Name": student.firstName,
      "Last Name": student.lastName,
      Email: student.email,
      "Registration Number": student.registrationNumber || "-",
      Department: student.department,
      Semester: student.semester || "-",
      Classes: student.studentClasses.map((sc) => sc.class.name).join(", ") || "-",
      "Joined Date": new Date(student.createdAt).toLocaleDateString(),
      Status: student.isActive ? "Active" : "Inactive",
    }));

    if (format === "pdf") {
      return generatePDF(formattedData);
    } else {
      return generateExcel(formattedData);
    }
  } catch (error) {
    console.error("Export students error:", error);
    return NextResponse.json(
      { error: "Failed to export students" },
      { status: 500 }
    );
  }
}

function generateExcel(data: any[]) {
  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Students");

  // Style header row
  const range = XLSX.utils.decode_range(ws["!ref"] || "A1");
  for (let C = range.s.c; C <= range.e.c; ++C) {
    const address = XLSX.utils.encode_col(C) + "1";
    ws[address].fill = { fgColor: { rgb: "4F46E5" } };
    ws[address].font = { bold: true, color: { rgb: "FFFFFF" } };
  }

  // Set column widths
  ws["!cols"] = [
    { wch: 15 },
    { wch: 15 },
    { wch: 25 },
    { wch: 18 },
    { wch: 15 },
    { wch: 10 },
    { wch: 25 },
    { wch: 15 },
    { wch: 10 },
  ];

  const buffer = XLSX.write(wb, { bookType: "xlsx", type: "array" });
  return new NextResponse(buffer, {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="students_${new Date().toISOString().split("T")[0]}.xlsx"`,
    },
  });
}

function generatePDF(data: any[]) {
  const doc = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  let yPosition = 15;

  // Title
  doc.setFontSize(15);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(30, 41, 59);
  doc.text("Student List Report", pageWidth / 2, yPosition, { align: "center" });

  yPosition += 7;
  doc.setFontSize(10.5);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(71, 85, 105);
  doc.text("Islamic University of Science and Technology - Department of Computer Science", pageWidth / 2, yPosition, { align: "center" });

  yPosition += 7;
  doc.setFontSize(8.5);
  doc.text(`Generated on: ${new Date().toLocaleDateString("en-IN")}`, 14, yPosition);
  doc.text(`Total Students: ${data.length}`, pageWidth - 14, yPosition, { align: "right" });

  yPosition += 6;

  const columns = [
    "First Name",
    "Last Name",
    "Email",
    "Roll No",
    "Department",
    "Sem",
    "Classes",
    "Joined Date",
    "Status",
  ];

  const colWidths = [26, 26, 48, 28, 28, 16, 44, 26, 20];
  const totalWidth = colWidths.reduce((a, b) => a + b, 0);
  const cellHeight = 8;
  const startX = 14;

  const drawHeader = (y: number) => {
    doc.setFillColor(37, 99, 235);
    doc.rect(startX, y, totalWidth, cellHeight, "F");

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

  data.forEach((item, rowIdx) => {
    if (yPosition + cellHeight > pageHeight - 12) {
      doc.addPage();
      yPosition = 15;
      drawHeader(yPosition);
      yPosition += cellHeight;
    }

    if (rowIdx % 2 === 0) {
      doc.setFillColor(248, 250, 252);
      doc.rect(startX, yPosition, totalWidth, cellHeight, "F");
    }

    doc.setDrawColor(226, 232, 240);
    doc.line(startX, yPosition + cellHeight, startX + totalWidth, yPosition + cellHeight);

    const rowData = [
      String(item["First Name"] || "-"),
      String(item["Last Name"] || "-"),
      String(item.Email || "-"),
      String(item["Registration Number"] || "-"),
      String(item.Department || "-"),
      String(item.Semester || "-"),
      String(item.Classes || "-"),
      String(item["Joined Date"] || "-"),
      String(item.Status || "-"),
    ];

    let cX = startX;
    rowData.forEach((val, idx) => {
      doc.line(cX + colWidths[idx], yPosition, cX + colWidths[idx], yPosition + cellHeight);

      if (idx === 8 && val === "Active") {
        doc.setTextColor(16, 185, 129);
        doc.setFont("helvetica", "bold");
      } else {
        doc.setTextColor(30, 41, 59);
        doc.setFont("helvetica", "normal");
      }

      doc.setFontSize(8);
      const textToDraw = doc.splitTextToSize(val, colWidths[idx] - 4)[0] || "";
      doc.text(textToDraw, cX + 2.5, yPosition + 5.2);
      cX += colWidths[idx];
    });

    yPosition += cellHeight;
  });

  const pdfBuffer = Buffer.from(doc.output("arraybuffer"));
  return new NextResponse(pdfBuffer, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="students_${new Date().toISOString().split("T")[0]}.pdf"`,
    },
  });
}
