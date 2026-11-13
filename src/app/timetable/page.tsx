"use client";

import { useState, useEffect } from "react";
import DashboardLayout from "@/components/layout/dashboard-layout";
import { motion } from "framer-motion";
import {
  Clock,
  MapPin,
  User,
  FlaskConical,
  Coffee,
  RefreshCw,
  Building,
  Loader,
} from "lucide-react";
import axios from "axios";
import toast from "react-hot-toast";
import { useSession } from "next-auth/react";

interface Slot {
  period: number | string;
  subject: string;
  teacher?: string;
  room?: string;
  isLunch?: boolean;
  isLab?: boolean;
}

interface DaySchedule {
  day: string;
  dayName: string;
  dayOfWeek: number;
  slots: Slot[];
}

export default function TimetablePage() {
  const { data: session } = useSession();
  const [scheduleData, setScheduleData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);

  // Today's day of week (1=Mon, 2=Tue, 3=Wed, 4=Thu, 5=Fri; fallback to Mon if weekend)
  const [selectedDay, setSelectedDay] = useState<string>(() => {
    const currentDay = new Date().getDay();
    if (currentDay === 2) return "Tue";
    if (currentDay === 3) return "Wed";
    if (currentDay === 4) return "Thu";
    if (currentDay === 5) return "Fri";
    return "Mon";
  });

  const userRole = (session?.user as any)?.role;
  const canSync = userRole === "ADMIN" || userRole === "HOD" || userRole === "TEACHER";

  useEffect(() => {
    fetchTimetable();
  }, []);

  const fetchTimetable = async () => {
    try {
      setLoading(true);
      const res = await axios.get("/api/timetable");
      setScheduleData(res.data?.schedule);
    } catch (err: any) {
      console.error("Failed to load timetable:", err);
      toast.error("Failed to load timetable");
    } finally {
      setLoading(false);
    }
  };

  const handleSyncToDatabase = async () => {
    try {
      setSyncing(true);
      const res = await axios.post("/api/timetable");
      toast.success(res.data?.message || "Timetable synced to database successfully!");
      fetchTimetable();
    } catch (err: any) {
      console.error("Sync error:", err);
      toast.error(err?.response?.data?.error || "Failed to sync timetable");
    } finally {
      setSyncing(false);
    }
  };

  const days: DaySchedule[] = scheduleData?.days || [];
  const periods = scheduleData?.periods || [];
  const activeDaySchedule = days.find((d) => d.day === selectedDay) || days[0];

  if (loading && !scheduleData) {
    return (
      <DashboardLayout>
        <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3">
          <Loader className="w-8 h-8 text-blue-600 animate-spin" />
          <p className="text-sm text-gray-500">Loading departmental timetable...</p>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6 max-w-7xl mx-auto pb-12 font-sans">
        {/* Department Timetable Banner */}
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-gradient-to-r from-slate-900 via-blue-950 to-indigo-950 rounded-2xl p-5 md:p-8 text-white shadow-md relative overflow-hidden border border-blue-900/40"
        >
          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <span className="px-3 py-1 bg-blue-500/20 text-blue-300 border border-blue-400/30 rounded-full text-[11px] font-bold uppercase tracking-wider">
                  Department of Computer Science
                </span>
                <span className="px-2.5 py-1 bg-white/10 rounded-full text-[11px] text-gray-300">
                  IUST
                </span>
              </div>
              <h1 className="text-2xl md:text-3xl font-black tracking-tight">
                Official Class Timetable
              </h1>
              <p className="text-blue-200/80 text-xs sm:text-sm mt-1 max-w-xl">
                Weekly schedule with assigned teachers, period timings, and room numbers (R-24 AB-1 &amp; DoCS Lab1).
              </p>
            </div>

            {canSync && (
              <button
                onClick={handleSyncToDatabase}
                disabled={syncing}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs sm:text-sm font-bold shadow-lg transition active:scale-95 disabled:opacity-50 self-start md:self-auto"
                title="Save these classes, teachers, rooms, and timetable slots to database"
              >
                <RefreshCw className={`w-4 h-4 ${syncing ? "animate-spin" : ""}`} />
                {syncing ? "Syncing Schedule..." : "Sync Schedule to DB"}
              </button>
            )}
          </div>
        </motion.div>

        {/* Room & Building Quick Reference Legend */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
          <div className="p-3.5 bg-white dark:bg-slate-900 rounded-xl border border-gray-200 dark:border-gray-800 flex items-center gap-3 shadow-xs">
            <div className="w-10 h-10 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 flex items-center justify-center flex-shrink-0">
              <Building className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-bold text-gray-900 dark:text-white">R-24 AB-1</p>
              <p className="text-[11px] text-gray-500">Room 24, Academic Block 1</p>
            </div>
          </div>

          <div className="p-3.5 bg-white dark:bg-slate-900 rounded-xl border border-gray-200 dark:border-gray-800 flex items-center gap-3 shadow-xs">
            <div className="w-10 h-10 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 flex items-center justify-center flex-shrink-0">
              <FlaskConical className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-bold text-gray-900 dark:text-white">DoCS Lab1</p>
              <p className="text-[11px] text-gray-500">Computer Science Laboratory 1</p>
            </div>
          </div>

          <div className="p-3.5 bg-white dark:bg-slate-900 rounded-xl border border-gray-200 dark:border-gray-800 flex items-center gap-3 shadow-xs sm:col-span-2 md:col-span-1">
            <div className="w-10 h-10 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-600 flex items-center justify-center flex-shrink-0">
              <Coffee className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-bold text-gray-900 dark:text-white">Lunch Break</p>
              <p className="text-[11px] text-gray-500">1:00 PM – 1:55 PM Daily</p>
            </div>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* MOBILE VIEW (< 1024px): Day Tabs & Vertical Timeline Cards */}
        {/* ========================================================================= */}
        <div className="lg:hidden space-y-4">
          {/* Day Selector Pills */}
          <div className="flex bg-gray-100 dark:bg-slate-800 p-1.5 rounded-2xl border border-gray-200 dark:border-gray-700 overflow-x-auto">
            {days.map((d) => (
              <button
                key={d.day}
                onClick={() => setSelectedDay(d.day)}
                className={`flex-1 min-w-[64px] py-2.5 px-3 rounded-xl text-xs font-extrabold transition text-center ${
                  selectedDay === d.day
                    ? "bg-blue-600 text-white shadow-md shadow-blue-500/25"
                    : "text-gray-600 dark:text-gray-400 hover:text-gray-900"
                }`}
              >
                {d.day}
                <span className="block text-[10px] font-medium opacity-80">{d.dayName}</span>
              </button>
            ))}
          </div>

          {/* Cards List for Selected Day */}
          <div className="space-y-3">
            {activeDaySchedule?.slots.map((slot, idx) => {
              const periodInfo = periods.find(
                (p: any) => String(p.period) === String(slot.period)
              );

              if (slot.isLunch) {
                return (
                  <div
                    key={idx}
                    className="p-4 bg-amber-50/70 dark:bg-amber-950/30 rounded-2xl border border-amber-200 dark:border-amber-900/50 flex items-center justify-between text-amber-800 dark:text-amber-300"
                  >
                    <div className="flex items-center gap-3">
                      <Coffee className="w-5 h-5 text-amber-600" />
                      <div>
                        <p className="font-bold text-sm">LUNCH BREAK</p>
                        <p className="text-xs text-amber-700/80 dark:text-amber-400">
                          1:00 PM – 1:55 PM
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-semibold px-2.5 py-1 bg-amber-200/50 dark:bg-amber-900/60 rounded-lg">
                      55 mins
                    </span>
                  </div>
                );
              }

              return (
                <div
                  key={idx}
                  className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-gray-200 dark:border-gray-800 shadow-xs space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider">
                      {periodInfo?.name || `Period ${slot.period}`}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs text-gray-500 font-medium">
                      <Clock className="w-3.5 h-3.5 text-gray-400" />
                      {periodInfo?.time}
                    </span>
                  </div>

                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-extrabold text-gray-900 dark:text-white text-base leading-snug">
                        {slot.subject}
                      </h3>
                      {slot.teacher && (
                        <p className="flex items-center gap-1.5 text-xs text-gray-600 dark:text-gray-300 mt-1">
                          <User className="w-3.5 h-3.5 text-blue-500 flex-shrink-0" />
                          <span>{slot.teacher}</span>
                        </p>
                      )}
                    </div>

                    {slot.isLab && (
                      <span className="px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 uppercase tracking-wider flex items-center gap-1 flex-shrink-0">
                        <FlaskConical className="w-3 h-3" />
                        LAB
                      </span>
                    )}
                  </div>

                  {slot.room && (
                    <div className="pt-2 border-t border-gray-100 dark:border-gray-800/60 flex items-center justify-between text-xs">
                      <span className="text-gray-400 text-[11px]">Classroom / Lab:</span>
                      <span className="font-semibold text-gray-800 dark:text-gray-200 flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-red-500" />
                        {slot.room}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* ========================================================================= */}
        {/* DESKTOP VIEW (>= 1024px): Full Weekly Matrix Table matching User's Image  */}
        {/* ========================================================================= */}
        <div className="hidden lg:block bg-white dark:bg-slate-900 rounded-3xl border border-gray-200 dark:border-gray-800 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="bg-slate-900 text-white text-center">
                  <th className="py-4 px-3 font-extrabold uppercase text-[11px] border-r border-slate-800 w-20">
                    DAY /<br />PERIOD
                  </th>
                  <th className="py-4 px-3 font-bold border-r border-slate-800">
                    PERIOD 1
                    <span className="block text-[10px] font-normal text-blue-200 mt-0.5">
                      9:40 AM–10:30 AM
                    </span>
                  </th>
                  <th className="py-4 px-3 font-bold border-r border-slate-800">
                    PERIOD 2
                    <span className="block text-[10px] font-normal text-blue-200 mt-0.5">
                      10:30 AM–11:20 AM
                    </span>
                  </th>
                  <th className="py-4 px-3 font-bold border-r border-slate-800">
                    PERIOD 3
                    <span className="block text-[10px] font-normal text-blue-200 mt-0.5">
                      11:20 AM–12:10 PM
                    </span>
                  </th>
                  <th className="py-4 px-3 font-bold border-r border-slate-800">
                    PERIOD 4
                    <span className="block text-[10px] font-normal text-blue-200 mt-0.5">
                      12:10 PM–1:00 PM
                    </span>
                  </th>
                  {/* Lunch Header */}
                  <th className="py-4 px-3 font-bold bg-amber-600 text-white border-r border-amber-700 w-24">
                    LUNCH
                    <span className="block text-[10px] font-normal text-amber-100 mt-0.5">
                      1:00 PM–1:55 PM
                    </span>
                  </th>
                  <th className="py-4 px-3 font-bold border-r border-slate-800">
                    PERIOD 5
                    <span className="block text-[10px] font-normal text-blue-200 mt-0.5">
                      1:55 PM–2:45 PM
                    </span>
                  </th>
                  <th className="py-4 px-3 font-bold">
                    PERIOD 6 &amp; 7 (LAB)
                    <span className="block text-[10px] font-normal text-blue-200 mt-0.5">
                      2:45 PM–4:25 PM
                    </span>
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-200 dark:divide-gray-800">
                {days.map((d, rowIdx) => {
                  const p1 = d.slots.find((s) => s.period === 1);
                  const p2 = d.slots.find((s) => s.period === 2);
                  const p3 = d.slots.find((s) => s.period === 3);
                  const p4 = d.slots.find((s) => s.period === 4);
                  const p5 = d.slots.find((s) => s.period === 5);
                  const lab = d.slots.find((s) => s.period === "6-7");

                  return (
                    <tr
                      key={d.day}
                      className={rowIdx % 2 === 0 ? "bg-white dark:bg-slate-900" : "bg-slate-50/60 dark:bg-slate-900/40"}
                    >
                      {/* Day Label */}
                      <td className="py-4 px-3 font-extrabold text-gray-800 dark:text-gray-200 text-center border-r border-gray-200 dark:border-gray-800 bg-slate-100/60 dark:bg-slate-800/40">
                        {d.day}
                      </td>

                      {/* Period 1 */}
                      <td className="p-3 border-r border-gray-200 dark:border-gray-800 align-top">
                        <p className="font-bold text-gray-900 dark:text-white leading-tight">
                          {p1?.subject}
                        </p>
                        {p1?.teacher && (
                          <p className="text-[11px] text-gray-500 mt-1">
                            {p1.teacher} • <span className="font-semibold text-gray-700 dark:text-gray-300">{p1.room}</span>
                          </p>
                        )}
                      </td>

                      {/* Period 2 */}
                      <td className="p-3 border-r border-gray-200 dark:border-gray-800 align-top">
                        <p className="font-bold text-gray-900 dark:text-white leading-tight">
                          {p2?.subject}
                        </p>
                        {p2?.teacher && (
                          <p className="text-[11px] text-gray-500 mt-1">
                            {p2.teacher} {p2.room ? `• ${p2.room}` : ""}
                          </p>
                        )}
                      </td>

                      {/* Period 3 */}
                      <td className="p-3 border-r border-gray-200 dark:border-gray-800 align-top">
                        <p className="font-bold text-gray-900 dark:text-white leading-tight">
                          {p3?.subject}
                        </p>
                        {p3?.teacher && (
                          <p className="text-[11px] text-gray-500 mt-1">
                            {p3.teacher} • <span className="font-semibold text-gray-700 dark:text-gray-300">{p3.room}</span>
                          </p>
                        )}
                      </td>

                      {/* Period 4 */}
                      <td className="p-3 border-r border-gray-200 dark:border-gray-800 align-top">
                        <p className="font-bold text-gray-900 dark:text-white leading-tight">
                          {p4?.subject}
                        </p>
                        {p4?.teacher && (
                          <p className="text-[11px] text-gray-500 mt-1">
                            {p4.teacher} • <span className="font-semibold text-gray-700 dark:text-gray-300">{p4.room}</span>
                          </p>
                        )}
                      </td>

                      {/* LUNCH Column with diagonal pattern */}
                      <td className="p-3 text-center border-r border-amber-200 dark:border-amber-900/40 bg-amber-50/70 dark:bg-amber-950/20 font-bold text-amber-700 dark:text-amber-400">
                        LUNCH
                      </td>

                      {/* Period 5 */}
                      <td className="p-3 border-r border-gray-200 dark:border-gray-800 align-top">
                        <p className="font-bold text-gray-900 dark:text-white leading-tight">
                          {p5?.subject}
                        </p>
                        {p5?.teacher && (
                          <p className="text-[11px] text-gray-500 mt-1">
                            {p5.teacher} {p5.room ? `• ${p5.room}` : ""}
                          </p>
                        )}
                      </td>

                      {/* Period 6 & 7 (LAB) */}
                      <td className="p-3 align-top bg-emerald-50/30 dark:bg-emerald-950/20">
                        <div className="flex items-center gap-1.5 mb-1">
                          <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-emerald-600 text-white tracking-wider">
                            LAB
                          </span>
                          <span className="font-bold text-gray-900 dark:text-white leading-tight">
                            {lab?.subject}
                          </span>
                        </div>
                        {lab?.teacher && (
                          <p className="text-[11px] text-gray-500">
                            {lab.teacher} • <span className="font-semibold text-emerald-700 dark:text-emerald-400">{lab.room}</span>
                          </p>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
