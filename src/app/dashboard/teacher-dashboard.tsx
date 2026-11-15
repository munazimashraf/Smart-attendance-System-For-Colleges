"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import Link from "next/link";
import { Clock, Users, BookOpen, ArrowRight, FileText, QrCode, HelpCircle, Calendar, MapPin, FlaskConical } from "lucide-react";
import axios from "axios";
import { UpcomingClassBanner } from "@/components/upcoming-class-banner";
import { TeacherTimetableCard } from "@/components/teacher-timetable-card";
import { getTimeMinutes } from "@/lib/timetable";
import { ALL_COURSE_TIMETABLES, MCA_SEM3_TIMETABLE } from "@/lib/timetable-data";

const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function getUpcomingClasses(classes: any[]) {
  const now = new Date();
  return classes
    .flatMap((cls) => (cls.timetableEntries || []).map((slot: any) => {
      const daysUntil = (slot.dayOfWeek - now.getDay() + 7) % 7;
      const next = new Date(now);
      next.setDate(now.getDate() + daysUntil);
      const minutes = getTimeMinutes(slot.startTime);
      next.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
      if (next <= now) next.setDate(next.getDate() + 7);
      return { ...slot, classId: cls.id, className: cls.name, subject: cls.subject, section: cls.section, next };
    }))
    .sort((a, b) => a.next.getTime() - b.next.getTime())
    .slice(0, 5);
}

export default function TeacherDashboard() {
  const [stats, setStats] = useState({
    myClassesCount: 0,
    totalStudents: 0,
    avgAttendance: "0%",
    questionCount: 0,
  });
  const [classes, setClasses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedDay, setSelectedDay] = useState<string>(() => {
    const day = new Date().getDay();
    if (day === 2) return "Tue";
    if (day === 3) return "Wed";
    if (day === 4) return "Thu";
    if (day === 5) return "Fri";
    return "Mon";
  });
  const [selectedCourseId, setSelectedCourseId] = useState<string>("MCA_SEM3");

  useEffect(() => {
    fetchDashboardData();
    fetchClasses();
  }, []);

  const fetchDashboardData = async () => {
    try {
      const res = await axios.get("/api/dashboard/stats");
      setStats(res.data);
    } catch (error) {
      console.error("Failed to load dashboard:", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchClasses = async () => {
    try {
      const res = await axios.get("/api/classes");
      setClasses(res.data);
    } catch (error) {
      console.error("Failed to load classes:", error);
    }
  };

  const statsData = [
    { label: "My Classes", value: stats.myClassesCount, icon: BookOpen, bg: "bg-blue-100 dark:bg-blue-900/30", text: "text-blue-700 dark:text-blue-400" },
    { label: "Total Students", value: stats.totalStudents, icon: Users, bg: "bg-green-100 dark:bg-green-900/30", text: "text-green-700 dark:text-green-400" },
    { label: "Avg Attendance", value: stats.avgAttendance, icon: Clock, bg: "bg-purple-100 dark:bg-purple-900/30", text: "text-purple-700 dark:text-purple-400" },
    { label: "Question Bank", value: stats.questionCount || "Active", icon: HelpCircle, bg: "bg-indigo-100 dark:bg-indigo-900/30", text: "text-indigo-700 dark:text-indigo-400" },
  ];

  const quickActions = [
    { label: "Take Attendance", description: "Activate classroom QR", href: "/teacher/attendance", icon: QrCode, gradient: "from-blue-600 to-indigo-600" },
    { label: "Official Timetable", description: "Department schedules", href: "/timetable", icon: Calendar, gradient: "from-indigo-600 to-purple-600" },
    { label: "Student List", description: "View enrolled students", href: "/teacher/students", icon: Users, gradient: "from-purple-600 to-pink-600" },
    { label: "Question Bank", description: "Add & manage questions", href: "/questions", icon: HelpCircle, gradient: "from-emerald-600 to-teal-600" },
    { label: "View Reports", description: "Attendance reports", href: "/teacher/reports", icon: FileText, gradient: "from-orange-500 to-amber-600" },
  ];
  const upcomingClasses = getUpcomingClasses(classes);

  return (
    <div className="space-y-5">
      <UpcomingClassBanner />

      {/* Teacher Timetable Photo Card (Viewn like a photo directly below Upcoming Class) */}
      <TeacherTimetableCard />

      {/* Stats Grid - 2 cols on mobile, 4 on desktop */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {statsData.map((stat, index) => {
          const Icon = stat.icon;
          return (
            <motion.div
              key={index}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
              className="bg-white dark:bg-slate-900 rounded-xl shadow-sm p-4"
            >
              <div className="flex items-center justify-between">
                <div className="min-w-0 mr-2">
                  <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 truncate">{stat.label}</p>
                  <p className="text-xl sm:text-3xl font-bold text-gray-900 dark:text-white mt-1">{stat.value}</p>
                </div>
                <div className={`w-9 h-9 sm:w-11 sm:h-11 rounded-lg ${stat.bg} ${stat.text} flex items-center justify-center flex-shrink-0`}>
                  <Icon className="w-5 h-5" />
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Quick Actions - 2 cols on mobile, 4 on desktop */}
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 }}>
        <h3 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white mb-3">Quick Actions</h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {quickActions.map((action, index) => {
            const Icon = action.icon;
            return (
              <Link key={index} href={action.href}>
                <motion.div
                  whileHover={{ scale: 1.03, y: -2 }}
                  whileTap={{ scale: 0.97 }}
                  className={`bg-gradient-to-br ${action.gradient} rounded-xl p-4 sm:p-5 text-white cursor-pointer shadow-lg hover:shadow-xl transition-shadow`}
                >
                  <Icon className="w-6 h-6 sm:w-8 sm:h-8 mb-2 sm:mb-3" />
                  <h4 className="font-bold text-sm sm:text-base leading-tight">{action.label}</h4>
                  <p className="text-xs opacity-80 mt-1 hidden sm:block">{action.description}</p>
                </motion.div>
              </Link>
            );
          })}
        </div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.45 }}
        className="bg-white dark:bg-slate-900 rounded-xl shadow-sm p-4 sm:p-6"
      >
        <h3 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white mb-4">Upcoming Classes</h3>
        {upcomingClasses.length === 0 ? (
          <p className="text-gray-500">No upcoming classes scheduled.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {upcomingClasses.map((item, index) => (
              <Link key={`${item.id}-${index}`} href={`/teacher/attendance?classId=${item.classId}`} className="p-4 border border-gray-200 dark:border-gray-700 rounded-xl hover:border-blue-500 transition">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-gray-900 dark:text-white">{item.subject}</p>
                    <p className="text-sm text-gray-500">{item.className} • Section {item.section}</p>
                  </div>
                  <Clock className="w-5 h-5 text-blue-600" />
                </div>
                <p className="text-sm text-blue-600 dark:text-blue-400 mt-3">
                  {dayNames[item.dayOfWeek]} • {item.next.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} • {item.room}
                </p>
              </Link>
            ))}
          </div>
        )}
      </motion.div>

      {/* Classes */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.5 }}
        className="bg-white dark:bg-slate-900 rounded-xl shadow-sm p-4 sm:p-6"
      >
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white">My Classes</h3>
          <Link href="/teacher/classes" className="text-blue-600 hover:text-blue-700 text-sm flex items-center gap-1">
            View All <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
        {loading ? (
          <div className="text-center py-8 text-gray-500">Loading...</div>
        ) : classes.length === 0 ? (
          <div className="text-center py-8 text-gray-500">No classes assigned</div>
        ) : (
          <div className="space-y-3">
            {classes.map((cls) => (
              <div
                key={cls.id}
                className="flex flex-col sm:flex-row sm:items-center gap-3 p-4 border border-gray-200 dark:border-gray-700 rounded-xl hover:bg-gray-50 dark:hover:bg-slate-800 transition"
              >
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-gray-900 dark:text-white">{cls.subject}</p>
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    {cls.name} • Sec {cls.section} • {cls.studentClasses?.length || 0} students
                  </p>
                </div>
                <Link
                  href={`/teacher/attendance?classId=${cls.id}`}
                  className="flex-shrink-0 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition text-sm font-medium text-center"
                >
                  Start Attendance
                </Link>
              </div>
            ))}
          </div>
        )}
      </motion.div>

      {/* Official Department Timetable Widget */}
      {(() => {
        const activeCourseSchedule =
          ALL_COURSE_TIMETABLES.find((c) => c.id === selectedCourseId) || MCA_SEM3_TIMETABLE;
        const activeDaySchedule =
          activeCourseSchedule.days.find((d) => d.day === selectedDay) || activeCourseSchedule.days[0];

        return (
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 sm:p-6 border border-gray-200/80 dark:border-gray-800 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold">
                    <Calendar className="w-4 h-4" />
                  </div>
                  <h2 className="text-lg font-bold text-gray-900 dark:text-white">
                    Official Department Timetable & Class Schedule
                  </h2>
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                  Preset schedules with rooms (R-24 AB-1, Room-1 AB IV &amp; DoCS Lab1) and assigned faculty.
                </p>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {/* Course Switcher */}
                <div className="inline-flex rounded-xl bg-gray-100 dark:bg-slate-800 p-1">
                  {[
                    { id: "MCA_SEM3", label: "MCA 3rd" },
                    { id: "MIT_SEM3", label: "MIT 3rd" },
                    { id: "FYUGP_SEM3", label: "FYUGP 3rd" },
                    { id: "FYUGP_SEM5", label: "FYUGP 5th" },
                    { id: "MCA_SEM1", label: "MCA/MIT 1st" },
                  ].map((c) => (
                    <button
                      key={c.id}
                      onClick={() => setSelectedCourseId(c.id)}
                      className={`px-2.5 py-1 text-xs font-bold rounded-lg transition cursor-pointer ${
                        selectedCourseId === c.id
                          ? "bg-blue-600 text-white shadow-sm"
                          : "text-gray-600 dark:text-gray-400 hover:text-gray-900"
                      }`}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>

                {/* Day Selector Pills */}
                <div className="inline-flex rounded-xl bg-gray-100 dark:bg-slate-800 p-1">
                  {["Mon", "Tue", "Wed", "Thu", "Fri"].map((d) => (
                    <button
                      key={d}
                      onClick={() => setSelectedDay(d)}
                      className={`px-2.5 py-1 text-xs font-bold rounded-lg transition cursor-pointer ${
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
                  className="px-3.5 py-1.5 text-xs font-bold bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 rounded-xl hover:bg-blue-100 transition whitespace-nowrap"
                >
                  Full Grid →
                </Link>
              </div>
            </div>

            {/* Selected Day Slots List */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {activeDaySchedule.slots.map((slot: any, sidx: number) => {
                const periodInfo = activeCourseSchedule.periods.find((p: any) => p.period === slot.period);
                const isLunch = slot.isLunch;
                const isLab = slot.isLab;

                if (isLunch) {
                  return (
                    <div
                      key={sidx}
                      className="bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-900/40 rounded-xl p-3.5 flex items-center justify-between text-xs text-amber-800 dark:text-amber-300"
                    >
                      <div>
                        <span className="font-bold">🍽️ Lunch Break</span>
                        <p className="text-[11px] text-amber-600 dark:text-amber-400 mt-0.5">
                          1:00 PM - 1:55 PM
                        </p>
                      </div>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-200/60 dark:bg-amber-900/60">
                        55 MINS
                      </span>
                    </div>
                  );
                }

                return (
                  <div
                    key={sidx}
                    className={`p-3.5 rounded-xl border transition flex flex-col justify-between ${
                      isLab
                        ? "bg-emerald-50/60 dark:bg-emerald-950/25 border-emerald-300 dark:border-emerald-800 ring-1 ring-emerald-500/20"
                        : "bg-gray-50/60 dark:bg-slate-800/50 border-gray-200/70 dark:border-gray-800"
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                            {typeof slot.period === "number" ? `Period ${slot.period}` : `Period ${slot.period}`}
                          </span>
                          {isLab && (
                            <span className="inline-flex items-center gap-0.5 text-[9px] font-extrabold px-1.5 py-0.2 rounded bg-emerald-600 text-white shadow-xs">
                              <FlaskConical className="w-2.5 h-2.5" /> LAB
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] font-medium text-gray-500">
                          {periodInfo?.time}
                        </span>
                      </div>

                      <h4
                        className={`font-bold text-sm leading-tight ${
                          isLab
                            ? "text-emerald-950 dark:text-emerald-200 font-extrabold"
                            : "text-gray-900 dark:text-white"
                        }`}
                      >
                        {slot.subject}
                      </h4>
                    </div>

                    <div className="mt-3 pt-2 border-t border-gray-200/60 dark:border-gray-700/60 flex items-center justify-between text-xs text-gray-600 dark:text-gray-300">
                      <span className="truncate max-w-[140px] font-medium">
                        👤 {slot.teacher || "Faculty"}
                      </span>
                      {slot.room && (
                        <span
                          className={`inline-flex items-center gap-1 font-bold text-[11px] ${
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
