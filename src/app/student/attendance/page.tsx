"use client";

import { Suspense, useState, useEffect } from "react";
import DashboardLayout from "@/components/layout/dashboard-layout";
import { motion } from "framer-motion";
import { AlertCircle, QrCode } from "lucide-react";
import { attendanceApi } from "@/lib/api";
import { useSession } from "next-auth/react";
import { useSearchParams } from "next/navigation";
import { QrAttendanceScanner } from "@/components/qr-attendance-scanner";

function StudentAttendanceContent() {
  const { data: session, status } = useSession();
  const searchParams = useSearchParams();
  const attendanceSessionToken = searchParams.get("session");
  const [stats, setStats] = useState<any>(null);
  const [loadingStats, setLoadingStats] = useState(false);

  useEffect(() => {
    if (session?.user && status === "authenticated") {
      fetchAttendanceStats();
    }
  }, [session, status]);

  const fetchAttendanceStats = async () => {
    try {
      setLoadingStats(true);
      const studentId = (session?.user as any)?.id;
      if (!studentId) return;
      const response = await attendanceApi.getStats(studentId);
      setStats(response);
    } catch {
      // Non-blocking: stats failure should never prevent attendance scanning
    } finally {
      setLoadingStats(false);
    }
  };

  const attendancePercentage = Number(stats?.percentage || 0);
  const isLowAttendance = stats && attendancePercentage < 75;

  return (
    <DashboardLayout>
      <div className="space-y-6 max-w-4xl mx-auto pb-10">
        {/* Attendance Scanner / Check-In Section */}
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800 p-5 sm:p-7"
        >
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-xl bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <QrCode className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-gray-900 dark:text-white">
                Classroom Attendance Check-In
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {attendanceSessionToken
                  ? "QR code verified! Enter your Roll Number below to mark your attendance."
                  : "Scan the teacher's classroom QR code or enter your roll number."}
              </p>
            </div>
          </div>

          <QrAttendanceScanner sessionToken={attendanceSessionToken || undefined} />
        </motion.div>

        {/* Low Attendance Alert (if logged in and stats available) */}
        {isLowAttendance && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-red-50 dark:bg-red-950/40 border border-red-300 dark:border-red-800 rounded-2xl p-4 flex items-start gap-3 text-xs"
          >
            <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-red-800 dark:text-red-300">
                ⚠️ Low Attendance Alert
              </p>
              <p className="text-red-700 dark:text-red-400 mt-0.5">
                Your current attendance is {attendancePercentage.toFixed(1)}%, which is below the minimum mandatory 75%. Please ensure you attend remaining classes regularly.
              </p>
            </div>
          </motion.div>
        )}

        {/* Attendance Stats Cards (for logged-in student) */}
        {session?.user && (
          <div className="space-y-4">
            <h3 className="text-sm font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
              My Attendance Summary
            </h3>

            {loadingStats ? (
              <div className="text-center py-6 text-xs text-gray-400">Loading attendance stats...</div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-white dark:bg-slate-900 rounded-xl shadow-sm border border-gray-200 dark:border-gray-800 p-4">
                  <span className="text-xs text-gray-500 block">Overall %</span>
                  <p className={`text-2xl font-black mt-1 ${attendancePercentage >= 75 ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}`}>
                    {attendancePercentage.toFixed(1)}%
                  </p>
                  <div className="w-full bg-gray-100 dark:bg-slate-800 h-1.5 rounded-full mt-2 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${attendancePercentage >= 75 ? "bg-emerald-500" : "bg-red-500"}`}
                      style={{ width: `${Math.min(100, attendancePercentage)}%` }}
                    />
                  </div>
                </div>

                <div className="bg-white dark:bg-slate-900 rounded-xl shadow-sm border border-gray-200 dark:border-gray-800 p-4">
                  <span className="text-xs text-gray-500 block">Total Lectures</span>
                  <p className="text-2xl font-black text-blue-600 dark:text-blue-400 mt-1">
                    {stats?.totalClasses || 0}
                  </p>
                  <span className="text-[10px] text-gray-400">Conducted</span>
                </div>

                <div className="bg-white dark:bg-slate-900 rounded-xl shadow-sm border border-gray-200 dark:border-gray-800 p-4">
                  <span className="text-xs text-gray-500 block">Days Present</span>
                  <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
                    {stats?.presentDays || 0}
                  </p>
                  <span className="text-[10px] text-emerald-600 dark:text-emerald-400">Attended</span>
                </div>

                <div className="bg-white dark:bg-slate-900 rounded-xl shadow-sm border border-gray-200 dark:border-gray-800 p-4">
                  <span className="text-xs text-gray-500 block">Days Absent</span>
                  <p className="text-2xl font-black text-red-600 dark:text-red-400 mt-1">
                    {stats?.absentDays || 0}
                  </p>
                  <span className="text-[10px] text-red-500">Missed</span>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}

export default function StudentAttendancePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-4">
          <div className="text-center space-y-2">
            <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-xs text-gray-500 font-medium">Opening attendance check-in...</p>
          </div>
        </div>
      }
    >
      <StudentAttendanceContent />
    </Suspense>
  );
}
