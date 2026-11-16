"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import Link from "next/link";
import { BookOpen, Clock, AlertCircle, Calendar, MapPin, HelpCircle, FlaskConical } from "lucide-react";
import axios from "axios";
import { UpcomingClassBanner } from "@/components/upcoming-class-banner";
import { OFFICIAL_TIMETABLE } from "@/lib/timetable-data";

interface StudentClassSummary {
  id: string;
  name: string;
  subject: string;
  instructor: string;
  attendance: number;
  classesTaken?: number;
  presentCount?: number;
  absentCount?: number;
}

export default function StudentDashboard() {
  const [dashboardData, setDashboardData] = useState({
    classes: [] as StudentClassSummary[],
    overallAttendance: "0%",
    classCount: 0,
  });

  const [timetableSchedule, setTimetableSchedule] = useState<any>(null);
  const [, setTimetableLoading] = useState(true);

  const [selectedDay, setSelectedDay] = useState<string>(() => {
    const day = new Date().getDay();
    if (day === 2) return "Tue";
    if (day === 3) return "Wed";
    if (day === 4) return "Thu";
    if (day === 5) return "Fri";
    return "Mon";
  });
  useEffect(() => {
    fetchDashboardData();
    fetchTimetableData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      const res = await axios.get("/api/dashboard/stats");
      setDashboardData(res.data);
    } catch (error) {
      console.error("Failed to fetch dashboard:", error);
    }
  };

  const fetchTimetableData = async () => {
    try {
      setTimetableLoading(true);
      const res = await axios.get("/api/timetable");
      if (res.data?.schedule) {
        setTimetableSchedule(res.data.schedule);
      }
    } catch (e) {
      console.error("Failed to load student timetable:", e);
    } finally {
      setTimetableLoading(false);
    }
  };

  const classes = dashboardData.classes || [];

  const getAttendanceColor = (attendance: number) => {
    if (attendance >= 75) return "text-green-600 dark:text-green-400";
    if (attendance >= 50) return "text-yellow-600 dark:text-yellow-400";
    return "text-red-600 dark:text-red-400";
  };

  const getBarColor = (attendance: number) => {
    if (attendance >= 75) return "bg-green-500";
    if (attendance >= 50) return "bg-yellow-500";
    return "bg-red-500";
  };

  return (
    <div className="space-y-5">
      <UpcomingClassBanner />
      {/* Welcome Banner */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-gradient-to-r from-blue-600 to-purple-600 rounded-xl p-5 sm:p-6 text-white"
      >
        <h2 className="text-xl sm:text-2xl font-bold mb-2">Welcome to IUST CS Attendance</h2>
        <p className="text-blue-100 text-sm sm:text-base mb-4">
          Stay on top of your attendance to meet the 75% requirement.
        </p>
        <Link
          href="/student/attendance"
          className="inline-block px-5 py-2 bg-white text-blue-600 rounded-lg font-semibold hover:bg-blue-50 transition text-sm"
        >
          Mark Attendance Now
        </Link>
      </motion.div>

      {/* Quick Actions */}
      <div className="grid grid-cols-2 gap-3">
        <Link href="/questions">
          <motion.div
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            className="bg-white dark:bg-slate-900 rounded-xl shadow-sm p-4 sm:p-5 cursor-pointer hover:shadow-lg transition border border-gray-100 dark:border-gray-800"
          >
            <HelpCircle className="w-7 h-7 sm:w-8 sm:h-8 text-indigo-600 mb-2 sm:mb-3" />
            <h4 className="font-bold text-sm sm:text-base text-gray-900 dark:text-white">Question Bank</h4>
            <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 mt-1 hidden sm:block">Exam & practice questions</p>
          </motion.div>
        </Link>

        <Link href="/student/attendance">
          <motion.div
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            className="bg-white dark:bg-slate-900 rounded-xl shadow-sm p-4 sm:p-5 cursor-pointer hover:shadow-lg transition border border-gray-100 dark:border-gray-800"
          >
            <Clock className="w-7 h-7 sm:w-8 sm:h-8 text-green-600 mb-2 sm:mb-3" />
            <h4 className="font-bold text-sm sm:text-base text-gray-900 dark:text-white">View Attendance</h4>
            <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 mt-1 hidden sm:block">Check your attendance record</p>
          </motion.div>
        </Link>
      </div>

      {/* Classes Grid */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-base sm:text-xl font-bold text-gray-900 dark:text-white">My Allotted Classes</h3>
          <Link
            href="/student/classes"
            className="text-xs sm:text-sm font-semibold text-blue-600 hover:text-blue-700 dark:text-blue-400"
          >
            View Details & Allotment →
          </Link>
        </div>

        {classes.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 rounded-xl p-6 border border-gray-100 dark:border-gray-800 text-center">
            <BookOpen className="w-8 h-8 text-gray-400 mx-auto mb-2" />
            <p className="text-sm font-medium text-gray-700 dark:text-gray-300">
              No classes allotted yet
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
              Your HOD or Admin can allot your course and subjects under Manage Users.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
            {classes.map((cls, index) => {
              const classesTaken = cls.classesTaken ?? 0;
              const presentCount = cls.presentCount ?? 0;
              const hasClasses = classesTaken > 0;

              return (
                <motion.div
                  key={cls.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.1 }}
                  className="bg-white dark:bg-slate-900 rounded-xl shadow-sm p-4 sm:p-5 hover:shadow-lg transition border border-gray-100 dark:border-gray-800 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-start justify-between mb-3">
                      <div className="min-w-0 mr-2">
                        <h4 className="font-bold text-sm sm:text-base text-gray-900 dark:text-white leading-tight">{cls.name}</h4>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 font-medium">{cls.subject}</p>
                      </div>
                      <div className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center flex-shrink-0">
                        <BookOpen className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                      </div>
                    </div>

                    <p className="text-xs text-gray-500 dark:text-gray-400 mb-3">{cls.instructor}</p>

                    {/* Classes Taken & Attended Info Badge */}
                    <div className="flex items-center justify-between text-xs py-1.5 px-2.5 mb-3 rounded-lg bg-gray-50 dark:bg-slate-800/60 border border-gray-100 dark:border-gray-800">
                      <div className="flex items-center gap-1.5 text-gray-600 dark:text-gray-300">
                        <Calendar className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 flex-shrink-0" />
                        <span className="text-[11px] font-medium">Classes Taken:</span>
                        <span className="font-bold text-gray-900 dark:text-white">{classesTaken}</span>
                      </div>
                      <div className="text-[11px] font-medium text-gray-500 dark:text-gray-400">
                        Attended: <strong className="text-emerald-600 dark:text-emerald-400 font-bold">{presentCount}</strong>
                        <span className="text-gray-400">/{classesTaken}</span>
                      </div>
                    </div>
                  </div>

                  <div>
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-gray-500">Attendance</span>
                        <span className={`font-bold text-sm ${!hasClasses ? "text-gray-400 dark:text-gray-500" : getAttendanceColor(cls.attendance)}`}>
                          {!hasClasses ? "0%" : `${cls.attendance}%`}
                        </span>
                      </div>
                      <div className="w-full h-1.5 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${!hasClasses ? "bg-gray-300 dark:bg-gray-700" : getBarColor(cls.attendance)}`}
                          style={{ width: `${!hasClasses ? 0 : cls.attendance}%` }}
                        />
                      </div>
                    </div>

                    {hasClasses && cls.attendance < 75 && (
                      <div className="mt-3 p-2 bg-yellow-50 dark:bg-yellow-900/20 rounded-lg text-yellow-700 dark:text-yellow-400 text-xs flex items-center gap-1.5">
                        <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                        Below required attendance (75%)
                      </div>
                    )}

                    {!hasClasses && (
                      <div className="mt-2.5 p-1.5 bg-slate-50 dark:bg-slate-800/40 rounded-lg text-slate-500 dark:text-slate-400 text-[11px] flex items-center gap-1.5">
                        <Clock className="w-3 h-3 text-slate-400 flex-shrink-0" />
                        No attendance taken yet
                      </div>
                    )}
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>

      {/* Department Class Timetable Widget */}
      {(() => {
        const currentSchedule = timetableSchedule || OFFICIAL_TIMETABLE;
        const currentDaySchedule =
          currentSchedule.days?.find((d: any) => d.day === selectedDay) ||
          currentSchedule.days?.[0];
        const slots = currentDaySchedule?.slots || [];

        return (
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 sm:p-5 border border-gray-100 dark:border-gray-800 shadow-sm space-y-3.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div>
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold">
                    <Calendar className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white">
                      {currentSchedule.title || "Class Timetable & Schedule"}
                    </h3>
                  </div>
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                  {currentSchedule.subtitle || "Official schedule with rooms and faculty."}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <div className="inline-flex rounded-xl bg-gray-100 dark:bg-slate-800 p-1">
                  {["Mon", "Tue", "Wed", "Thu", "Fri"].map((d) => (
                    <button
                      key={d}
                      onClick={() => setSelectedDay(d)}
                      className={`px-2.5 py-1 text-xs font-bold rounded-lg transition ${
                        selectedDay === d
                          ? "bg-blue-600 text-white shadow-sm"
                          : "text-gray-600 dark:text-gray-400 hover:text-gray-900"
                      }`}
                    >
                      {d}
                    </button>
                  ))}
                </div>

                <Link
                  href="/timetable"
                  className="px-3 py-1 text-xs font-bold bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 rounded-lg hover:bg-blue-100 transition whitespace-nowrap"
                >
                  Full Grid →
                </Link>
              </div>
            </div>

            {/* Selected Day Slots */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {slots.map((slot: any, sidx: number) => {
                const periodInfo = currentSchedule.periods?.find(
                  (p: any) => p.period === slot.period
                );
                const isLunch = slot.isLunch;
                const isLab = slot.isLab;

                if (isLunch) {
                  return (
                    <div
                      key={sidx}
                      className="bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-900/40 rounded-xl p-3 flex items-center justify-between text-xs text-amber-800 dark:text-amber-300"
                    >
                      <span className="font-bold">🍽️ Lunch Break (1:00 PM - 1:55 PM)</span>
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-200/60 dark:bg-amber-900/60">
                        55M
                      </span>
                    </div>
                  );
                }

                return (
                  <div
                    key={sidx}
                    className={`p-3 rounded-xl border transition flex flex-col justify-between ${
                      isLab
                        ? "bg-emerald-50/60 dark:bg-emerald-950/25 border-emerald-300 dark:border-emerald-800 ring-1 ring-emerald-500/20"
                        : "bg-gray-50/60 dark:bg-slate-800/50 border-gray-200/70 dark:border-gray-800"
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-1 mb-1">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                            Period {slot.period}
                          </span>
                          {isLab && (
                            <span className="inline-flex items-center gap-0.5 text-[9px] font-extrabold px-1.5 py-0.2 rounded bg-emerald-600 text-white shadow-xs">
                              <FlaskConical className="w-2.5 h-2.5" /> LAB
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] text-gray-500 font-medium">
                          {periodInfo?.time}
                        </span>
                      </div>
                      <h4
                        className={`font-bold text-xs sm:text-sm leading-tight ${
                          isLab
                            ? "text-emerald-950 dark:text-emerald-200 font-extrabold"
                            : "text-gray-900 dark:text-white"
                        }`}
                      >
                        {slot.subject}
                      </h4>
                    </div>

                    <div className="mt-2.5 pt-1.5 border-t border-gray-200/60 dark:border-gray-700/60 flex items-center justify-between text-[11px] text-gray-600 dark:text-gray-300">
                      <span className="truncate max-w-[130px]">👤 {slot.teacher || "Faculty"}</span>
                      {slot.room && (
                        <span
                          className={`inline-flex items-center gap-1 font-bold ${
                            isLab
                              ? "text-emerald-600 dark:text-emerald-400"
                              : "text-blue-600 dark:text-blue-400"
                          }`}
                        >
                          <MapPin className="w-3 h-3" />
                          {slot.room}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })()}
    </div>
  );
}
