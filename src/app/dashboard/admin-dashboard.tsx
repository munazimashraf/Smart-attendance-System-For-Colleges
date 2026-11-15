"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  BarChart,
  Users,
  Calendar,
  BookOpen,
  QrCode,
  UserCheck,
  Clock,
  MapPin,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  UserPlus,
  FlaskConical,
} from "lucide-react";
import Link from "next/link";
import axios from "axios";
import { OFFICIAL_TIMETABLE, ALL_COURSE_TIMETABLES } from "@/lib/timetable-data";

export default function AdminDashboard() {
  const [stats, setStats] = useState({
    totalUsers: 0,
    totalClasses: 0,
    attendanceRate: "0%",
    pendingApprovals: 0,
  });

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
    fetchStats();
  }, []);

  const fetchStats = async () => {
    try {
      const [statsRes, pendingRes] = await Promise.allSettled([
        axios.get("/api/dashboard/stats"),
        axios.get("/api/users/pending"),
      ]);

      let st: any = {};
      if (statsRes.status === "fulfilled") {
        st = statsRes.value.data;
      }

      let pendingCount = 0;
      if (pendingRes.status === "fulfilled" && Array.isArray(pendingRes.value.data)) {
        pendingCount = pendingRes.value.data.length;
      }

      setStats({
        totalUsers: st.totalUsers || 0,
        totalClasses: st.totalClasses || 0,
        attendanceRate: st.attendanceRate || "0%",
        pendingApprovals: pendingCount,
      });
    } catch (error) {
      console.error("Failed to fetch dashboard stats:", error);
    }
  };

  const adminActions = [
    {
      title: "Manage Users & Class Allotments",
      desc: "Edit student/teacher names, reset passwords, change roll numbers, and assign courses & subjects",
      href: "/hod/manage-users",
      icon: Users,
      badge: stats.pendingApprovals > 0 ? `${stats.pendingApprovals} Pending` : undefined,
      color: "from-blue-600 to-indigo-600",
    },
    {
      title: "Department Timetable",
      desc: "Official Monday-Friday schedule with Rooms (R-24 AB-1 & DoCS Lab1) and faculty assignments",
      href: "/timetable",
      icon: Calendar,
      color: "from-indigo-600 to-purple-600",
    },
    {
      title: "Student Registration QR",
      desc: "Display or share QR code so students can scan and register on their phones",
      href: "/hod/manage-users",
      icon: QrCode,
      color: "from-emerald-600 to-teal-600",
    },
    {
      title: "Courses & Subjects",
      desc: "Create courses, add curriculum subjects, and assign teachers to each subject",
      href: "/hod/courses",
      icon: BookOpen,
      color: "from-amber-600 to-orange-600",
    },
    {
      title: "Manage Classes",
      desc: "Manage sections, timetable slots, and student enrollments per class",
      href: "/hod/manage-classes",
      icon: BarChart,
      color: "from-sky-600 to-cyan-600",
    },
    {
      title: "Add Student Manually",
      desc: "Directly register a student with Roll Number and enroll in course subjects",
      href: "/hod/add-student",
      icon: UserPlus,
      color: "from-rose-600 to-pink-600",
    },
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Welcome Banner */}
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-gradient-to-r from-blue-700 via-indigo-600 to-purple-700 rounded-2xl p-6 sm:p-8 text-white shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4"
      >
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/20 backdrop-blur-md text-xs font-semibold mb-2">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Administrator Control Hub</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Welcome to Admin Dashboard
          </h1>
          <p className="text-blue-100 text-sm sm:text-base mt-1">
            Department of Computer Science • Islamic University of Science & Technology
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Link
            href="/hod/manage-users"
            className="px-4 py-2.5 bg-white text-blue-700 font-bold text-xs sm:text-sm rounded-xl shadow-md hover:bg-blue-50 transition flex items-center gap-2"
          >
            <Users className="w-4 h-4" />
            <span>Manage Users & Allotments</span>
          </Link>
          <Link
            href="/timetable"
            className="px-4 py-2.5 bg-white/10 hover:bg-white/20 border border-white/20 text-white font-bold text-xs sm:text-sm rounded-xl transition flex items-center gap-2 backdrop-blur-sm"
          >
            <Calendar className="w-4 h-4" />
            <span>View Timetable</span>
          </Link>
        </div>
      </motion.div>

      {/* Pending Registrations Alert (if any) */}
      {stats.pendingApprovals > 0 && (
        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-amber-800 dark:text-amber-300"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center font-bold flex-shrink-0 animate-pulse">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <p className="font-extrabold text-sm sm:text-base">
                {stats.pendingApprovals} Student Registration{stats.pendingApprovals > 1 ? "s" : ""} Waiting for Approval!
              </p>
              <p className="text-xs text-amber-700/80 dark:text-amber-400">
                Students scanned the Registration QR code and entered their details. Confirm to enroll them.
              </p>
            </div>
          </div>
          <Link
            href="/hod/manage-users"
            className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-xl transition shadow-sm whitespace-nowrap self-start sm:self-auto"
          >
            Review & Approve Now →
          </Link>
        </motion.div>
      )}

      {/* Metrics Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 sm:p-5 border border-gray-100 dark:border-gray-800 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs text-gray-500 dark:text-gray-400 font-medium">Total Registered Users</p>
            <p className="text-2xl sm:text-3xl font-extrabold text-gray-900 dark:text-white mt-1">
              {stats.totalUsers}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 flex items-center justify-center">
            <Users className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 sm:p-5 border border-gray-100 dark:border-gray-800 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs text-gray-500 dark:text-gray-400 font-medium">Classes & Subjects</p>
            <p className="text-2xl sm:text-3xl font-extrabold text-gray-900 dark:text-white mt-1">
              {stats.totalClasses}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-purple-50 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400 flex items-center justify-center">
            <BookOpen className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 sm:p-5 border border-gray-100 dark:border-gray-800 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs text-gray-500 dark:text-gray-400 font-medium">Department Attendance</p>
            <p className="text-2xl sm:text-3xl font-extrabold text-green-600 dark:text-green-400 mt-1">
              {stats.attendanceRate}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-green-50 dark:bg-green-900/30 text-green-600 dark:text-green-400 flex items-center justify-center">
            <UserCheck className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 sm:p-5 border border-gray-100 dark:border-gray-800 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs text-gray-500 dark:text-gray-400 font-medium">Pending Approvals</p>
            <p className={`text-2xl sm:text-3xl font-extrabold mt-1 ${stats.pendingApprovals > 0 ? "text-amber-600" : "text-gray-900 dark:text-white"}`}>
              {stats.pendingApprovals}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400 flex items-center justify-center">
            <Clock className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Admin Action Hub */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-blue-600" />
            <span>Administrative Controls & Management</span>
          </h2>
          <span className="text-xs text-gray-400 font-medium">Direct Shortcuts</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {adminActions.map((action, idx) => {
            const Icon = action.icon;
            return (
              <Link key={idx} href={action.href}>
                <motion.div
                  whileHover={{ y: -3, scale: 1.01 }}
                  whileTap={{ scale: 0.98 }}
                  className="bg-white dark:bg-slate-900 border border-gray-200/80 dark:border-gray-800 rounded-2xl p-5 shadow-sm hover:shadow-md transition flex flex-col justify-between h-full group"
                >
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <div
                        className={`w-11 h-11 rounded-xl bg-gradient-to-tr ${action.color} text-white flex items-center justify-center shadow-md`}
                      >
                        <Icon className="w-6 h-6" />
                      </div>
                      {action.badge && (
                        <span className="px-2.5 py-1 text-xs font-bold rounded-full bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-300 animate-pulse">
                          {action.badge}
                        </span>
                      )}
                    </div>
                    <h3 className="font-bold text-base text-gray-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition leading-snug">
                      {action.title}
                    </h3>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 leading-relaxed">
                      {action.desc}
                    </p>
                  </div>

                  <div className="mt-4 pt-3 border-t border-gray-100 dark:border-gray-800 flex items-center justify-between text-xs font-bold text-blue-600 dark:text-blue-400">
                    <span>Open Tool</span>
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                  </div>
                </motion.div>
              </Link>
            );
          })}
        </div>
      </div>

      {/* Official Department Timetable Widget */}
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
              Preset schedule with rooms (R-24 AB-1 & DoCS Lab1) and assigned faculty.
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
                  className={`px-3 py-1.5 text-xs font-bold rounded-lg transition ${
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
        {(() => {
          const activeCourseSchedule =
            ALL_COURSE_TIMETABLES.find((c) => c.id === selectedCourseId) || OFFICIAL_TIMETABLE;
          const activeDaySchedule =
            activeCourseSchedule.days.find((d) => d.day === selectedDay) || activeCourseSchedule.days[0];

          return (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {activeDaySchedule.slots.map((slot: any, sidx: number) => {
                const periodInfo = activeCourseSchedule.periods.find((p) => p.period === slot.period);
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
          );
        })()}
      </div>
    </div>
  );
}
