"use client";

import DashboardLayout from "@/components/layout/dashboard-layout";
import { QrCode } from "lucide-react";

export default function RegisterStudentFacePage() {
  return (
    <DashboardLayout>
      <div className="max-w-2xl mx-auto bg-white dark:bg-slate-900 rounded-xl p-8 shadow-sm text-center">
        <QrCode className="w-12 h-12 mx-auto text-blue-600 mb-4" />
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
          QR Code Attendance
        </h2>
        <p className="text-gray-600 dark:text-gray-400 mt-2">
          Face registration has been removed. Teachers activate attendance from
          the QR Attendance page, and enrolled students scan the code using
          their own login.
        </p>
      </div>
    </DashboardLayout>
  );
}
