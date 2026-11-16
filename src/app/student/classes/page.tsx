"use client";

import { useEffect, useState } from "react";
import DashboardLayout from "@/components/layout/dashboard-layout";
import { motion } from "framer-motion";
import {
  Calendar,
  Clock,
  MapPin,
  AlertCircle,
  ExternalLink,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import axios from "axios";
import toast from "react-hot-toast";
import { formatTimeOnly } from "@/lib/timetable";

interface TimetableSlot {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  room?: string | null;
}

interface AllottedClass {
  id: string;
  name: string;
  subject: string;
  section: string;
  department: string;
  semester: number;
  teacher?: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  };
  timetableEntries?: TimetableSlot[];
  attendance?: number;
  classesTaken?: number;
  presentCount?: number;
}

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function formatSlotTime(val: string) {
  if (!val) return "";
  try {
    return formatTimeOnly(val);
  } catch {
    return val;
  }
}

export default function StudentClassesPage() {
  const [classes, setClasses] = useState<AllottedClass[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchMyClasses();
  }, []);

  const fetchMyClasses = async () => {
    try {
      setLoading(true);
      const [classesRes, statsRes] = await Promise.allSettled([
        axios.get("/api/classes"),
        axios.get("/api/dashboard/stats"),
      ]);

      let classList: AllottedClass[] = [];
      if (classesRes.status === "fulfilled") {
        classList = classesRes.value.data || [];
      }

      // Merge attendance if stats succeeded
      if (statsRes.status === "fulfilled" && statsRes.value.data?.classes) {
        const statsMap = new Map<string, any>();
        statsRes.value.data.classes.forEach((sc: any) => {
          statsMap.set(sc.id, sc);
        });

        classList = classList.map((c) => ({
          ...c,
          attendance: statsMap.get(c.id)?.attendance ?? 0,
          classesTaken: statsMap.get(c.id)?.classesTaken ?? 0,
          presentCount: statsMap.get(c.id)?.presentCount ?? 0,
        }));
      }

      setClasses(classList);
    } catch (err) {
      console.error("Error loading allotted classes:", err);
      toast.error("Failed to load your allotted classes");
    } finally {
      setLoading(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6 max-w-7xl mx-auto pb-12">
        {/* Header Banner */}
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-gradient-to-r from-blue-700 via-indigo-600 to-purple-700 rounded-2xl p-6 sm:p-8 text-white shadow-lg relative overflow-hidden"
        >
          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/20 backdrop-blur-md text-xs font-semibold mb-2">
                <Sparkles className="w-3.5 h-3.5 text-yellow-300" />
                <span>Class & Course Allotment</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                My Allotted Classes
              </h1>
              <p className="text-blue-100 text-sm sm:text-base mt-1 max-w-xl">
                View all the courses, subjects, professors, and class schedules assigned to you for this academic term.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <Link
                href="/timetable"
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-white/10 hover:bg-white/20 border border-white/20 rounded-xl text-white text-sm font-semibold transition backdrop-blur-sm"
              >
                <Calendar className="w-4 h-4" />
                <span>Weekly Timetable</span>
              </Link>
              <Link
                href="/student/attendance"
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-white text-blue-700 hover:bg-blue-50 rounded-xl text-sm font-bold shadow-md transition"
              >
                <Clock className="w-4 h-4" />
                <span>Scan Attendance</span>
              </Link>
            </div>
          </div>
        </motion.div>

        {/* Classes List */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-gray-100 dark:border-gray-800 shadow-sm animate-pulse space-y-4"
              >
                <div className="h-5 bg-gray-200 dark:bg-slate-800 rounded w-2/3" />
                <div className="h-4 bg-gray-100 dark:bg-slate-800 rounded w-1/2" />
                <div className="h-10 bg-gray-100 dark:bg-slate-800 rounded w-full" />
              </div>
            ))}
          </div>
        ) : classes.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-8 sm:p-12 text-center shadow-sm max-w-xl mx-auto"
          >
            <div className="w-16 h-16 rounded-2xl bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto mb-4">
              <AlertCircle className="w-8 h-8" />
            </div>
            <h3 className="text-xl font-bold text-gray-900 dark:text-white">
              No Classes Allotted Yet
            </h3>
            <p className="text-gray-500 dark:text-gray-400 text-sm mt-2 leading-relaxed">
              You haven&apos;t been enrolled in any course or subjects yet. Please reach out to your HOD or Admin to assign your course and subjects under <strong>Manage Users</strong>.
            </p>
            <div className="mt-6 flex justify-center gap-3">
              <Link
                href="/timetable"
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium text-sm rounded-xl transition shadow-sm"
              >
                View Department Timetable
              </Link>
            </div>
          </motion.div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-gray-900 dark:text-white flex items-center gap-2">
                <span>Enrolled Subjects ({classes.length})</span>
              </h2>
              <span className="text-xs font-semibold text-gray-500 dark:text-gray-400 bg-gray-100 dark:bg-slate-800 px-3 py-1 rounded-full">
                Active Term
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {classes.map((cls, idx) => (
                <motion.div
                  key={cls.id}
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.05 }}
                  className="bg-white dark:bg-slate-900 border border-gray-200/80 dark:border-gray-800 rounded-2xl p-5 shadow-sm hover:shadow-md transition flex flex-col justify-between"
                >
                  <div>
                    {/* Top Chips */}
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <span className="px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 font-bold text-xs uppercase tracking-wide">
                        {cls.name}
                      </span>
                      <span className="text-xs font-medium px-2 py-0.5 rounded-md bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-gray-300">
                        Sec {cls.section || "A"} • Sem {cls.semester}
                      </span>
                    </div>

                    {/* Subject Title */}
                    <h3 className="text-lg font-bold text-gray-900 dark:text-white leading-snug">
                      {cls.subject}
                    </h3>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                      {cls.department}
                    </p>

                    {/* Teacher info */}
                    <div className="mt-4 pt-3 border-t border-gray-100 dark:border-gray-800/80 flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-indigo-500 to-purple-600 text-white flex items-center justify-center font-bold text-xs shadow-sm">
                        {cls.teacher
                          ? `${cls.teacher.firstName?.[0] || ""}${cls.teacher.lastName?.[0] || ""}`
                          : "T"}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs text-gray-400">Assigned Teacher</p>
                        <p className="text-sm font-semibold text-gray-800 dark:text-gray-200 truncate">
                          {cls.teacher
                            ? `${cls.teacher.firstName} ${cls.teacher.lastName}`
                            : "Faculty Assigned"}
                        </p>
                      </div>
                    </div>

                    {/* Schedule Slots */}
                    {cls.timetableEntries && cls.timetableEntries.length > 0 && (
                      <div className="mt-3.5 space-y-1.5 bg-gray-50 dark:bg-slate-800/50 p-2.5 rounded-xl border border-gray-100 dark:border-gray-800">
                        <p className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">
                          Schedule & Room
                        </p>
                        <div className="space-y-1">
                          {cls.timetableEntries.slice(0, 3).map((slot, sidx) => (
                            <div
                              key={sidx}
                              className="text-xs text-gray-700 dark:text-gray-300 flex items-center justify-between"
                            >
                              <span className="font-medium text-gray-900 dark:text-gray-100">
                                {DAYS[slot.dayOfWeek]}: {formatSlotTime(slot.startTime)} - {formatSlotTime(slot.endTime)}
                              </span>
                              {slot.room && (
                                <span className="inline-flex items-center gap-1 text-[11px] text-blue-600 dark:text-blue-400 font-semibold">
                                  <MapPin className="w-3 h-3" />
                                  {slot.room}
                                </span>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Attendance bar and action button */}
                  <div className="mt-5 pt-3 border-t border-gray-100 dark:border-gray-800 space-y-3">
                    {/* Classes Taken & Attended Info Badge */}
                    <div className="flex items-center justify-between text-xs py-1.5 px-2.5 rounded-lg bg-gray-50 dark:bg-slate-800/60 border border-gray-100 dark:border-gray-800">
                      <div className="flex items-center gap-1.5 text-gray-600 dark:text-gray-300">
                        <Calendar className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 flex-shrink-0" />
                        <span className="text-[11px] font-medium">Classes Taken:</span>
                        <span className="font-bold text-gray-900 dark:text-white">{cls.classesTaken ?? 0}</span>
                      </div>
                      <div className="text-[11px] font-medium text-gray-500 dark:text-gray-400">
                        Attended: <strong className="text-emerald-600 dark:text-emerald-400 font-bold">{cls.presentCount ?? 0}</strong>
                        <span className="text-gray-400">/{cls.classesTaken ?? 0}</span>
                      </div>
                    </div>

                    {cls.attendance !== undefined && (
                      <div className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="text-gray-500">Attendance</span>
                          <span
                            className={`font-bold ${
                              (cls.classesTaken ?? 0) === 0
                                ? "text-gray-400 dark:text-gray-500"
                                : cls.attendance >= 75
                                ? "text-green-600 dark:text-green-400"
                                : "text-amber-600 dark:text-amber-400"
                            }`}
                          >
                            {(cls.classesTaken ?? 0) === 0 ? "0%" : `${cls.attendance}%`}
                          </span>
                        </div>
                        <div className="w-full h-1.5 bg-gray-100 dark:bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              (cls.classesTaken ?? 0) === 0
                                ? "bg-gray-300 dark:bg-gray-700"
                                : cls.attendance >= 75
                                ? "bg-green-500"
                                : "bg-amber-500"
                            }`}
                            style={{ width: `${(cls.classesTaken ?? 0) === 0 ? 0 : Math.min(cls.attendance, 100)}%` }}
                          />
                        </div>
                      </div>
                    )}

                    <Link
                      href="/student/attendance"
                      className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-semibold rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 dark:bg-blue-950/50 dark:hover:bg-blue-900/60 dark:text-blue-300 transition"
                    >
                      <span>Mark Attendance</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
