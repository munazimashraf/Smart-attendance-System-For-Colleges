"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  BarChart,
  Users,
  BookOpen,
  UserPlus,
  Calendar,
  QrCode,
  MapPin,
  Clock,
  FlaskConical,
} from "lucide-react";
import Link from "next/link";
import axios from "axios";
import { OFFICIAL_TIMETABLE, ALL_COURSE_TIMETABLES } from "@/lib/timetable-data";

export default function HODDashboard() {
  const [stats, setStats] = useState({
    totalStudents: 0,
    totalTeachers: 0,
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
        totalStudents: st.totalStudents || 0,
        totalTeachers: st.totalTeachers || 0,
        totalClasses: st.totalClasses || 0,
        attendanceRate: st.attendanceRate || "0%",
        pendingApprovals: pendingCount,
      });
    } catch (error) {
      console.error("Failed to fetch dashboard stats:", error);
    }
  };

  const statsData = [
    { label: "Total Students", value: stats.totalStudents, icon: Users, bg: "bg-blue-100 dark:bg-blue-900/30", text: "text-blue-700 dark:text-blue-400" },
    { label: "Total Teachers", value: stats.totalTeachers, icon: Users, bg: "bg-green-100 dark:bg-green-900/30", text: "text-green-700 dark:text-green-400" },
    { label: "Classes & Subjects", value: stats.totalClasses, icon: BarChart, bg: "bg-purple-100 dark:bg-purple-900/30", text: "text-purple-700 dark:text-purple-400" },
    { label: "Pending Approvals", value: stats.pendingApprovals, icon: Clock, bg: "bg-amber-100 dark:bg-amber-900/30", text: "text-amber-700 dark:text-amber-400" },
  ];

  const quickLinks = [
    { label: "Manage Users & Allotments", href: "/hod/manage-users", icon: Users, gradient: "from-blue-600 to-indigo-600", badge: stats.pendingApprovals > 0 ? `${stats.pendingApprovals} Pending` : undefined },
    { label: "Class Timetable", href: "/timetable", icon: Calendar, gradient: "from-indigo-600 to-purple-600" },
    { label: "Student Registration QR", href: "/hod/manage-users", icon: QrCode, gradient: "from-emerald-600 to-teal-600" },
    { label: "Courses & Subjects", href: "/hod/courses", icon: BookOpen, gradient: "from-amber-600 to-orange-600" },
    { label: "Add Student", href: "/hod/add-student", icon: UserPlus, gradient: "from-cyan-600 to-blue-600" },
    { label: "Manage Classes", href: "/hod/manage-classes", icon: BarChart, gradient: "from-purple-600 to-pink-600" },
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Welcome */}
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-gradient-to-r from-blue-700 via-indigo-600 to-purple-700 rounded-2xl p-6 sm:p-8 text-white shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4"
      >
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">Welcome Back, HOD!</h1>
          <p className="text-blue-100 text-sm sm:text-base mt-1">
            Department of Computer Science • Manage attendance, timetables, and class allotments
          </p>
        </div>

        <div className="flex gap-2.5">
          <Link
            href="/hod/manage-users"
            className="px-4 py-2 bg-white text-blue-700 font-bold text-xs sm:text-sm rounded-xl shadow-md hover:bg-blue-50 transition"
          >
            Manage Users & Allotments
          </Link>
          <Link
            href="/timetable"
            className="px-4 py-2 bg-white/10 hover:bg-white/20 border border-white/20 text-white font-bold text-xs sm:text-sm rounded-xl transition"
          >
            Timetable
          </Link>
        </div>
      </motion.div>

      {/* Stats Grid - 2 on mobile, 4 on desktop */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {statsData.map((stat, index) => {
          const Icon = stat.icon;
          return (
            <motion.div
              key={index}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
              className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm p-4 border border-gray-100 dark:border-gray-800"
            >
              <div className="flex items-center justify-between">
                <div className="min-w-0 mr-2">
                  <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 truncate">{stat.label}</p>
                  <p className="text-xl sm:text-3xl font-bold text-gray-900 dark:text-white mt-1">{stat.value}</p>
                </div>
                <div className={`w-9 h-9 sm:w-11 sm:h-11 rounded-xl ${stat.bg} ${stat.text} flex items-center justify-center flex-shrink-0`}>
                  <Icon className="w-5 h-5" />
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Quick Links */}
      <div>
        <h3 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white mb-3">
          Quick Actions & User Management
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {quickLinks.map((link, index) => {
            const Icon = link.icon;
            return (
              <Link key={index} href={link.href}>
                <motion.div
                  whileHover={{ scale: 1.03, y: -2 }}
                  whileTap={{ scale: 0.97 }}
                  className={`bg-gradient-to-br ${link.gradient} rounded-2xl p-4 text-white cursor-pointer shadow-md hover:shadow-lg transition flex flex-col justify-between h-32 relative overflow-hidden`}
                >
                  <div className="flex items-center justify-between">
                    <Icon className="w-6 h-6" />
                    {link.badge && (
                      <span className="px-2 py-0.5 text-[10px] font-extrabold bg-white text-amber-700 rounded-full animate-pulse">
                        {link.badge}
                      </span>
                    )}
                  </div>
                  <h4 className="font-bold text-xs sm:text-sm leading-tight">{link.label}</h4>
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
                Department Timetable & Class Schedule
              </h2>
            </div>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
              Official schedule with rooms (R-24 AB-1 & DoCS Lab1) and assigned faculty.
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

        {/* Selected Day Slots */}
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
