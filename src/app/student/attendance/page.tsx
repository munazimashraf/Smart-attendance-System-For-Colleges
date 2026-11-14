"use client";

import { Suspense, useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import { AlertCircle, QrCode } from "lucide-react";
import { attendanceApi } from "@/lib/api";
import { useSession } from "next-auth/react";
import { useSearchParams } from "next/navigation";
import { QrAttendanceScanner } from "@/components/qr-attendance-scanner";
import DashboardLayout from "@/components/layout/dashboard-layout";

function AttendanceCheckInContent() {
  const { data: session } = useSession();
  const searchParams = useSearchParams();

  // Read session token from search params or window URL immediately
  const [sessionToken, setSessionToken] = useState<string | null>(() => {
    return searchParams.get("session") || null;
  });

  const [stats, setStats] = useState<any>(null);
  const [loadingStats, setLoadingStats] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        const params = new URLSearchParams(window.location.search);
        const token = params.get("session");
        if (token) setSessionToken(token);
      } catch {}
    }
  }, [searchParams]);

  useEffect(() => {
    if (session?.user && !sessionToken) {
      fetchAttendanceStats();
    }
  }, [session, sessionToken]);

  const fetchAttendanceStats = async () => {
    try {
      setLoadingStats(true);
      const studentId = (session?.user as any)?.id;
      if (!studentId) return;
      const response = await attendanceApi.getStats(studentId);
      setStats(response);
    } catch {
      // Non-blocking
    } finally {
      setLoadingStats(false);
    }
  };

  const attendancePercentage = Number(stats?.percentage || 0);
  const isLowAttendance = stats && attendancePercentage < 75;

  // When a classroom QR code was scanned (direct link with session token in URL)
  // or user is not logged in: render a clean, ultra-reliable standalone check-in screen
  if (sessionToken || !session?.user) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col justify-between p-4 sm:p-6 font-sans">
        {/* Top Header */}
        <header className="max-w-md w-full mx-auto flex items-center justify-between pb-4 border-b border-gray-200/80 dark:border-gray-800">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-white dark:bg-slate-800 p-1 flex items-center justify-center shadow-xs border border-gray-200 dark:border-gray-700">
              <Image
                src="/iust-logo.png"
                alt="IUST Logo"
                width={32}
                height={32}
                className="object-contain"
              />
            </div>
            <div>
              <span className="font-extrabold text-sm sm:text-base text-gray-900 dark:text-white block leading-tight">
                IUST CS
              </span>
              <span className="text-[10px] text-gray-500 uppercase tracking-wider block">
                Classroom Attendance
              </span>
            </div>
          </div>

          <Link
            href="/login"
            className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
          >
            {session?.user ? "Go to Dashboard" : "Sign In"}
          </Link>
        </header>

        {/* Main Check-In Form Card */}
        <main className="max-w-md w-full mx-auto my-auto py-6">
          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            className="space-y-4"
          >
            <QrAttendanceScanner sessionToken={sessionToken || undefined} />
          </motion.div>
        </main>

        {/* Footer */}
        <footer className="max-w-md w-full mx-auto text-center pt-4 border-t border-gray-100 dark:border-gray-900">
          <p className="text-[10px] tracking-wider uppercase font-semibold text-gray-400 dark:text-gray-500">
            Developed By <span className="text-gray-600 dark:text-gray-300 font-bold">MUNAZIM ASHRAF BHAT</span>
          </p>
        </footer>
      </div>
    );
  }

  // When logged in as student inside the dashboard portal
  return (
    <DashboardLayout>
      <div className="space-y-6 max-w-4xl mx-auto pb-10">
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
                Scan Classroom QR
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Scan the active QR code displayed by your teacher to record attendance.
              </p>
            </div>
          </div>

          <QrAttendanceScanner sessionToken={sessionToken || undefined} />
        </motion.div>

        {/* Low Attendance Alert */}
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
                Your current attendance is {attendancePercentage.toFixed(1)}%, which is below the minimum mandatory 75%.
              </p>
            </div>
          </motion.div>
        )}

        {/* Stats Cards */}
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
                </div>

                <div className="bg-white dark:bg-slate-900 rounded-xl shadow-sm border border-gray-200 dark:border-gray-800 p-4">
                  <span className="text-xs text-gray-500 block">Days Present</span>
                  <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
                    {stats?.presentDays || 0}
                  </p>
                </div>

                <div className="bg-white dark:bg-slate-900 rounded-xl shadow-sm border border-gray-200 dark:border-gray-800 p-4">
                  <span className="text-xs text-gray-500 block">Days Absent</span>
                  <p className="text-2xl font-black text-red-600 dark:text-red-400 mt-1">
                    {stats?.absentDays || 0}
                  </p>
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
      <AttendanceCheckInContent />
    </Suspense>
  );
}
