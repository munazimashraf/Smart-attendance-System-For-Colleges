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
  GraduationCap,
  Sparkles,
  ChevronDown,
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
  isSplit?: boolean;
  splitOptions?: { subject: string; teacher: string; room: string }[];
}

interface DaySchedule {
  day: string;
  dayName: string;
  dayOfWeek: number;
  slots: Slot[];
}

export default function TimetablePage() {
  const { data: session } = useSession();
  const [selectedCourse, setSelectedCourse] = useState<string>("MCA");
  const [selectedSemester, setSelectedSemester] = useState<number>(3);
  const [userEnrolledCourse, setUserEnrolledCourse] = useState<string | null>(null);
  const [userEnrolledSemester, setUserEnrolledSemester] = useState<number | null>(null);
  const [coursesList, setCoursesList] = useState<string[]>(["MCA", "MIT", "FYUGP", "MCA / MIT"]);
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
    const init = async () => {
      try {
        setLoading(true);
        const res = await axios.get("/api/timetable");
        if (res.data) {
          const defaultCourse = res.data.userEnrolledCourse || res.data.selectedCourse || "MCA";
          const defaultSemester = res.data.userEnrolledSemester || res.data.selectedSemester || 3;
          setSelectedCourse(defaultCourse);
          setSelectedSemester(defaultSemester);
          setUserEnrolledCourse(res.data.userEnrolledCourse || null);
          setUserEnrolledSemester(res.data.userEnrolledSemester || null);
          setScheduleData(res.data.schedule);
          if (res.data.coursesList && Array.isArray(res.data.coursesList)) {
            setCoursesList(res.data.coursesList);
          }
        }
      } catch (err: any) {
        console.error("Failed to load initial timetable:", err);
        toast.error("Failed to load timetable");
      } finally {
        setLoading(false);
      }
    };
    init();
  }, []);

  const fetchTimetable = async (course: string, semester: number) => {
    try {
      setLoading(true);
      const res = await axios.get(`/api/timetable?course=${encodeURIComponent(course)}&semester=${semester}`);
      setScheduleData(res.data?.schedule);
      if (res.data?.coursesList && Array.isArray(res.data.coursesList)) {
        setCoursesList(res.data.coursesList);
      }
    } catch (err: any) {
      console.error("Failed to load timetable:", err);
      toast.error("Failed to load timetable");
    } finally {
      setLoading(false);
    }
  };

  const handleCourseChange = (newCourse: string) => {
    setSelectedCourse(newCourse);
    fetchTimetable(newCourse, selectedSemester);
  };

  const handleSemesterChange = (newSemester: number) => {
    setSelectedSemester(newSemester);
    fetchTimetable(selectedCourse, newSemester);
  };

  const handleSyncToDatabase = async () => {
    try {
      setSyncing(true);
      const res = await axios.post("/api/timetable");
      toast.success(res.data?.message || "Timetables synced to database successfully!", { duration: 6000 });
      fetchTimetable(selectedCourse, selectedSemester);
    } catch (err: any) {
      console.error("Sync error:", err);
      toast.error(err?.response?.data?.error || "Failed to sync timetable");
    } finally {
      setSyncing(false);
    }
  };

  const handleSelectPreset = (course: string, semester: number) => {
    setSelectedCourse(course);
    setSelectedSemester(semester);
    fetchTimetable(course, semester);
  };

  const days: DaySchedule[] = scheduleData?.days || [];
  const periods = scheduleData?.periods || [];
  const activeDaySchedule = days.find((d) => d.day === selectedDay) || days[0];

  const isMcaSem3 = (selectedCourse === "MCA" || selectedCourse === "MCA 3rd Sem") && selectedSemester === 3;
  const isMitSem3 = selectedCourse === "MIT" && selectedSemester === 3;
  const isFyugpSem3 = selectedCourse === "FYUGP" && selectedSemester === 3;
  const isFyugpSem5 = selectedCourse === "FYUGP" && selectedSemester === 5;
  const isMcaMitSem1 = (selectedCourse === "MCA / MIT" || selectedCourse === "MCA") && selectedSemester === 1;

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
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <span className="px-3 py-1 bg-blue-500/20 text-blue-300 border border-blue-400/30 rounded-full text-[11px] font-bold uppercase tracking-wider">
                  Department of Computer Science
                </span>
                <span className="px-2.5 py-1 bg-white/10 rounded-full text-[11px] text-gray-300">
                  IUST
                </span>
                {isMcaSem3 && (
                  <span className="px-2.5 py-1 bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 rounded-full text-[11px] font-semibold flex items-center gap-1">
                    <Sparkles className="w-3 h-3" /> Official Autumn 2026
                  </span>
                )}
              </div>
              <h1 className="text-2xl md:text-3xl font-black tracking-tight">
                {scheduleData?.title || `Class Timetable — ${selectedCourse}, Semester ${selectedSemester}`}
              </h1>
              <p className="text-blue-200/80 text-xs sm:text-sm mt-1 max-w-xl">
                {scheduleData?.subtitle || "Weekly schedule with assigned faculty, period timings, and room numbers."}
              </p>
            </div>

            {canSync && (
              <button
                onClick={handleSyncToDatabase}
                disabled={syncing}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs sm:text-sm font-bold shadow-lg transition active:scale-95 disabled:opacity-50 self-start md:self-auto shrink-0"
                title="Save classes, teachers, rooms, and timetable slots to database"
              >
                <RefreshCw className={`w-4 h-4 ${syncing ? "animate-spin" : ""}`} />
                {syncing ? "Syncing Schedule..." : "Sync Schedule to DB"}
              </button>
            )}
          </div>
        </motion.div>

        {/* ========================================================================= */}
        {/* COURSE & SEMESTER SELECTION CONTROLS                                       */}
        {/* ========================================================================= */}
        <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl border border-gray-200 dark:border-gray-800 shadow-xs space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 flex items-center justify-center shrink-0">
                <GraduationCap className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-gray-900 dark:text-white text-sm">
                  Filter Official Timetable
                </h3>
                <p className="text-xs text-gray-500">
                  Select course and semester to view exact departmental timetable & timings
                </p>
              </div>
            </div>

            {/* Dropdown Filters */}
            <div className="flex flex-wrap items-center gap-3">
              {/* Course Selector Dropdown */}
              <div className="flex-1 sm:flex-none min-w-[170px]">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1">
                  Course
                </label>
                <div className="relative">
                  <select
                    value={selectedCourse}
                    onChange={(e) => handleCourseChange(e.target.value)}
                    className="w-full appearance-none bg-slate-50 dark:bg-slate-800 border border-gray-300 dark:border-gray-700 rounded-xl px-3.5 py-2 text-xs font-bold text-gray-900 dark:text-white pr-8 focus:outline-none focus:ring-2 focus:ring-blue-500 transition cursor-pointer"
                  >
                    {coursesList.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-4 h-4 text-gray-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              {/* Semester Selector Dropdown */}
              <div className="flex-1 sm:flex-none min-w-[140px]">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1">
                  Semester
                </label>
                <div className="relative">
                  <select
                    value={selectedSemester}
                    onChange={(e) => handleSemesterChange(Number(e.target.value))}
                    className="w-full appearance-none bg-slate-50 dark:bg-slate-800 border border-gray-300 dark:border-gray-700 rounded-xl px-3.5 py-2 text-xs font-bold text-gray-900 dark:text-white pr-8 focus:outline-none focus:ring-2 focus:ring-blue-500 transition cursor-pointer"
                  >
                    <option value={1}>Semester 1st</option>
                    <option value={2}>Semester 2nd</option>
                    <option value={3}>Semester 3rd</option>
                    <option value={4}>Semester 4th</option>
                    <option value={5}>Semester 5th</option>
                    <option value={6}>Semester 6th</option>
                    <option value={7}>Semester 7th</option>
                    <option value={8}>Semester 8th</option>
                  </select>
                  <ChevronDown className="w-4 h-4 text-gray-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>
            </div>
          </div>

          {/* Enrolled Course Banner for Students */}
          {userEnrolledCourse && (
            <div className="flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-emerald-950/40 dark:to-teal-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 text-xs">
              <div className="flex items-center gap-2">
                <span className="text-base">🎓</span>
                <span>
                  You are enrolled in <strong>{userEnrolledCourse}</strong> (Semester {userEnrolledSemester}).
                </span>
              </div>
              {(selectedCourse !== userEnrolledCourse || selectedSemester !== userEnrolledSemester) && (
                <button
                  onClick={() => handleSelectPreset(userEnrolledCourse, userEnrolledSemester || 3)}
                  className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] transition shadow-xs cursor-pointer shrink-0"
                >
                  Switch to My Timetable
                </button>
              )}
            </div>
          )}

          {/* Quick Departmental Shortcut Pills */}
          <div className="pt-3 border-t border-gray-100 dark:border-gray-800 flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider mr-1">
              Quick Presets:
            </span>

            <button
              onClick={() => handleSelectPreset("MCA", 3)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                isMcaSem3
                  ? "bg-blue-600 text-white shadow-sm"
                  : "bg-gray-100 dark:bg-slate-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-slate-700"
              }`}
            >
              <span>MCA (Semester 3rd)</span>
              <span className={`text-[9px] px-1.5 py-0.2 rounded font-black ${
                isMcaSem3 ? "bg-white/20 text-white" : "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
              }`}>
                Autumn 2026
              </span>
            </button>

            <button
              onClick={() => handleSelectPreset("MIT", 3)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                isMitSem3
                  ? "bg-blue-600 text-white shadow-sm"
                  : "bg-gray-100 dark:bg-slate-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-slate-700"
              }`}
            >
              <span>MIT (Semester 3rd)</span>
              <span className={`text-[9px] px-1.5 py-0.2 rounded font-black ${
                isMitSem3 ? "bg-white/20 text-white" : "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
              }`}>
                Autumn 2026
              </span>
            </button>

            <button
              onClick={() => handleSelectPreset("FYUGP", 3)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                isFyugpSem3
                  ? "bg-blue-600 text-white shadow-sm"
                  : "bg-gray-100 dark:bg-slate-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-slate-700"
              }`}
            >
              <span>FYUGP (Semester 3rd)</span>
              <span className={`text-[9px] px-1.5 py-0.2 rounded font-black ${
                isFyugpSem3 ? "bg-white/20 text-white" : "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
              }`}>
                Autumn 2026
              </span>
            </button>

            <button
              onClick={() => handleSelectPreset("FYUGP", 5)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                isFyugpSem5
                  ? "bg-blue-600 text-white shadow-sm"
                  : "bg-gray-100 dark:bg-slate-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-slate-700"
              }`}
            >
              <span>FYUGP (Semester 5th)</span>
              <span className={`text-[9px] px-1.5 py-0.2 rounded font-black ${
                isFyugpSem5 ? "bg-white/20 text-white" : "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
              }`}>
                Autumn 2026
              </span>
            </button>

            <button
              onClick={() => handleSelectPreset("MCA / MIT", 1)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                isMcaMitSem1
                  ? "bg-blue-600 text-white shadow-sm"
                  : "bg-gray-100 dark:bg-slate-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-slate-700"
              }`}
            >
              <span>MCA / MIT (Semester 1st)</span>
            </button>
          </div>
        </div>

        {/* Room & Building Quick Reference Legend */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
          <div className="p-3.5 bg-white dark:bg-slate-900 rounded-xl border border-gray-200 dark:border-gray-800 flex items-center gap-3 shadow-xs">
            <div className="w-10 h-10 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 flex items-center justify-center flex-shrink-0">
              <Building className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-bold text-gray-900 dark:text-white">R-24 AB-1 &amp; Room-2 AB IV</p>
              <p className="text-[11px] text-gray-500">Academic Block 1 &amp; Block IV</p>
            </div>
          </div>

          <div className="p-3.5 bg-white dark:bg-slate-900 rounded-xl border border-gray-200 dark:border-gray-800 flex items-center gap-3 shadow-xs">
            <div className="w-10 h-10 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 flex items-center justify-center flex-shrink-0">
              <FlaskConical className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-bold text-gray-900 dark:text-white">Lab 1, DoCS &amp; DoCS Lab1</p>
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

              if (slot.isSplit && slot.splitOptions) {
                return (
                  <div
                    key={idx}
                    className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-purple-200 dark:border-purple-900/50 shadow-xs space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-purple-600 dark:text-purple-400 uppercase tracking-wider flex items-center gap-1.5">
                        <span className="px-1.5 py-0.5 rounded bg-purple-600 text-white text-[9px] font-black">SPLIT</span>
                        Period {slot.period} (Elective Options)
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs text-gray-500 font-medium">
                        <Clock className="w-3.5 h-3.5 text-gray-400" />
                        {periodInfo?.time || "3:35 PM – 4:25 PM"}
                      </span>
                    </div>

                    <div className="space-y-2">
                      {slot.splitOptions.map((opt, oIdx) => (
                        <div key={oIdx} className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-gray-100 dark:border-gray-700/60">
                          <h4 className="font-bold text-gray-900 dark:text-white text-sm">
                            {opt.subject}
                          </h4>
                          <div className="flex items-center justify-between text-xs text-gray-500 mt-1">
                            <span className="flex items-center gap-1">
                              <User className="w-3 h-3 text-blue-500" /> {opt.teacher}
                            </span>
                            <span className="flex items-center gap-1 font-medium text-gray-700 dark:text-gray-300">
                              <MapPin className="w-3 h-3 text-red-500" /> {opt.room}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              }

              return (
                <div
                  key={idx}
                  className={`p-4 rounded-2xl border transition space-y-2.5 ${
                    slot.isLab
                      ? "bg-emerald-50/50 dark:bg-emerald-950/30 border-l-4 border-l-emerald-500 border-emerald-200 dark:border-emerald-800/80 shadow-sm"
                      : "bg-white dark:bg-slate-900 border-gray-200 dark:border-gray-800 shadow-xs"
                  }`}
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
                      <span className="px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-emerald-600 text-white uppercase tracking-wider flex items-center gap-1 flex-shrink-0 shadow-sm">
                        <FlaskConical className="w-3 h-3" />
                        LAB
                      </span>
                    )}
                  </div>

                  {slot.room && (
                    <div className="pt-2 border-t border-gray-100 dark:border-gray-800/60 flex items-center justify-between text-xs">
                      <span className="text-gray-400 text-[11px]">Classroom / Lab:</span>
                      <span className={`font-semibold flex items-center gap-1 ${slot.isLab ? "text-emerald-700 dark:text-emerald-400 font-bold" : "text-gray-800 dark:text-gray-200"}`}>
                        <MapPin className={`w-3.5 h-3.5 ${slot.isLab ? "text-emerald-600" : "text-red-500"}`} />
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
        {/* DESKTOP VIEW (>= 1024px): Full Weekly Matrix Table                         */}
        {/* ========================================================================= */}
        <div className="hidden lg:block bg-white dark:bg-slate-900 rounded-3xl border border-gray-200 dark:border-gray-800 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            {isMcaSem3 ? (
              // -------------------------------------------------------------
              // MCA SEMESTER 3RD TABLE (Autumn 2026 Official Layout)
              // -------------------------------------------------------------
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
                    <th className="py-4 px-3 font-bold border-r border-slate-800">
                      PERIOD 6
                      <span className="block text-[10px] font-normal text-blue-200 mt-0.5">
                        2:45 PM–3:35 PM
                      </span>
                    </th>
                    <th className="py-4 px-3 font-bold">
                      PERIOD 7
                      <span className="block text-[10px] font-normal text-blue-200 mt-0.5">
                        3:35 PM–4:25 PM
                      </span>
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-gray-200 dark:divide-gray-800">
                  {/* Monday */}
                  <tr className="bg-white dark:bg-slate-900">
                    <td className="py-4 px-3 font-extrabold text-gray-800 dark:text-gray-200 text-center border-r border-gray-200 dark:border-gray-800 bg-slate-100/60 dark:bg-slate-800/40">
                      Mon
                    </td>
                    <td colSpan={2} className="p-3 border-r border-gray-200 dark:border-gray-800 align-top bg-emerald-50 dark:bg-emerald-950/30 border-l-4 border-l-emerald-500 shadow-sm">
                      <div className="flex items-center gap-1.5 mb-1">
                        <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-emerald-600 text-white tracking-wider shadow-sm">LAB</span>
                        <span className="font-bold text-gray-900 dark:text-white">Full Stack Development</span>
                      </div>
                      <p className="text-[11px] text-gray-500">Dr Farooq Ayoub · <span className="font-semibold text-emerald-700 dark:text-emerald-400">Lab 1, DoCS</span></p>
                    </td>
                    <td className="p-3 border-r border-gray-200 dark:border-gray-800 align-top">
                      <p className="font-bold text-gray-900 dark:text-white leading-tight">Open Source Technologies</p>
                      <p className="text-[11px] text-gray-500 mt-1">Dr Naira Shah · <span className="font-semibold text-gray-700 dark:text-gray-300">Lab 1, DoCS</span></p>
                    </td>
                    <td className="p-3 border-r border-gray-200 dark:border-gray-800 align-top">
                      <p className="font-bold text-gray-900 dark:text-white leading-tight">Data Communication &amp; Networks</p>
                      <p className="text-[11px] text-gray-500 mt-1">Prof. Rumaan Bashir · <span className="font-semibold text-gray-700 dark:text-gray-300">Lab 1, DoCS</span></p>
                    </td>
                    <td className="p-3 text-center border-r border-amber-200 dark:border-amber-900/40 bg-amber-50/70 dark:bg-amber-950/20 font-bold text-amber-700 dark:text-amber-400">
                      LUNCH
                    </td>
                    <td className="p-3 border-r border-gray-200 dark:border-gray-800 align-top">
                      <p className="font-bold text-gray-900 dark:text-white leading-tight">Machine Learning</p>
                      <p className="text-[11px] text-gray-500 mt-1">Dr Nawaz Ali Lone · <span className="font-semibold text-gray-700 dark:text-gray-300">R-24 AB-1</span></p>
                    </td>
                    <td className="p-3 border-r border-gray-200 dark:border-gray-800 align-top">
                      <p className="font-bold text-gray-900 dark:text-white leading-tight">Natural Language Processing</p>
                      <p className="text-[11px] text-gray-500 mt-1">Dr Shimu Firdoos · <span className="font-semibold text-gray-700 dark:text-gray-300">R-24 AB-1</span></p>
                    </td>
                    <td className="p-3 align-top">
                      <p className="font-bold text-gray-900 dark:text-white leading-tight">Analysis and Design of Algorithms</p>
                      <p className="text-[11px] text-gray-500 mt-1">Dr Naira Shah · <span className="font-semibold text-gray-700 dark:text-gray-300">R-24 AB-1</span></p>
                    </td>
                  </tr>

                  {/* Tuesday */}
                  <tr className="bg-slate-50/60 dark:bg-slate-900/40">
                    <td className="py-4 px-3 font-extrabold text-gray-800 dark:text-gray-200 text-center border-r border-gray-200 dark:border-gray-800 bg-slate-100/60 dark:bg-slate-800/40">
                      Tue
                    </td>
                    <td className="p-3 border-r border-gray-200 dark:border-gray-800 align-top">
                      <p className="font-bold text-gray-900 dark:text-white leading-tight">Data Communication &amp; Networks</p>
                      <p className="text-[11px] text-gray-500 mt-1">Prof. Rumaan Bashir · <span className="font-semibold text-gray-700 dark:text-gray-300">DoCS Lab1</span></p>
                    </td>
                    <td colSpan={2} className="p-3 border-r border-gray-200 dark:border-gray-800 align-top bg-emerald-50 dark:bg-emerald-950/30 border-l-4 border-l-emerald-500 shadow-sm">
                      <div className="flex items-center gap-1.5 mb-1">
                        <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-emerald-600 text-white tracking-wider shadow-sm">LAB</span>
                        <span className="font-bold text-gray-900 dark:text-white">Machine Learning</span>
                      </div>
                      <p className="text-[11px] text-gray-500">Dr Nawaz Ali Lone · <span className="font-semibold text-emerald-700 dark:text-emerald-400">DoCS Lab1</span></p>
                    </td>
                    <td className="p-3 border-r border-gray-200 dark:border-gray-800 align-top">
                      <p className="font-bold text-gray-900 dark:text-white leading-tight">Computer Fundamentals</p>
                      <p className="text-[11px] text-gray-500 mt-1">Dr Nawaz Ali Lone · <span className="font-semibold text-gray-700 dark:text-gray-300">R-24 AB-1</span></p>
                    </td>
                    <td className="p-3 text-center border-r border-amber-200 dark:border-amber-900/40 bg-amber-50/70 dark:bg-amber-950/20 font-bold text-amber-700 dark:text-amber-400">
                      LUNCH
                    </td>
                    <td className="p-3 border-r border-gray-200 dark:border-gray-800 align-top">
                      <p className="font-bold text-gray-900 dark:text-white leading-tight">Full Stack Development</p>
                      <p className="text-[11px] text-gray-500 mt-1">Dr Farooq Ayoub · <span className="font-semibold text-gray-700 dark:text-gray-300">R-24 AB-1</span></p>
                    </td>
                    <td className="p-3 border-r border-gray-200 dark:border-gray-800 align-top">
                      <p className="font-bold text-gray-900 dark:text-white leading-tight">Analysis and Design of Algorithms</p>
                      <p className="text-[11px] text-gray-500 mt-1">Dr Naira Shah · <span className="font-semibold text-gray-700 dark:text-gray-300">R-24 AB-1</span></p>
                    </td>
                    <td className="p-3 align-top">
                      <p className="font-bold text-gray-900 dark:text-white leading-tight">Bioinformatics</p>
                      <p className="text-[11px] text-gray-500 mt-1">Dr Najmu Nissa · <span className="font-semibold text-gray-700 dark:text-gray-300">R-24 AB-1</span></p>
                    </td>
                  </tr>

                  {/* Wednesday */}
                  <tr className="bg-white dark:bg-slate-900">
                    <td className="py-4 px-3 font-extrabold text-gray-800 dark:text-gray-200 text-center border-r border-gray-200 dark:border-gray-800 bg-slate-100/60 dark:bg-slate-800/40">
                      Wed
                    </td>
                    <td className="p-3 border-r border-gray-200 dark:border-gray-800 align-top">
                      <p className="font-bold text-gray-900 dark:text-white leading-tight">Machine Learning</p>
                      <p className="text-[11px] text-gray-500 mt-1">Dr Nawaz Ali Lone · <span className="font-semibold text-gray-700 dark:text-gray-300">DoCS Lab1</span></p>
                    </td>
                    <td colSpan={2} className="p-3 border-r border-gray-200 dark:border-gray-800 align-top bg-emerald-50 dark:bg-emerald-950/30 border-l-4 border-l-emerald-500 shadow-sm">
                      <div className="flex items-center gap-1.5 mb-1">
                        <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-emerald-600 text-white tracking-wider shadow-sm">LAB</span>
                        <span className="font-bold text-gray-900 dark:text-white">Open Source Technologies</span>
                      </div>
                      <p className="text-[11px] text-gray-500">Dr Naira Shah · <span className="font-semibold text-emerald-700 dark:text-emerald-400">DoCS Lab1</span></p>
                    </td>
                    <td className="p-3 border-r border-gray-200 dark:border-gray-800 align-top">
                      <p className="font-bold text-gray-900 dark:text-white leading-tight">Computer Fundamentals</p>
                      <p className="text-[11px] text-gray-500 mt-1">Dr Nawaz Ali Lone · <span className="font-semibold text-gray-700 dark:text-gray-300">R-24 AB-1</span></p>
                    </td>
                    <td className="p-3 text-center border-r border-amber-200 dark:border-amber-900/40 bg-amber-50/70 dark:bg-amber-950/20 font-bold text-amber-700 dark:text-amber-400">
                      LUNCH
                    </td>
                    <td className="p-3 border-r border-gray-200 dark:border-gray-800 align-top">
                      <p className="font-bold text-gray-900 dark:text-white leading-tight">Full Stack Development</p>
                      <p className="text-[11px] text-gray-500 mt-1">Dr Farooq Ayoub · <span className="font-semibold text-gray-700 dark:text-gray-300">R-24 AB-1</span></p>
                    </td>
                    <td className="p-3 border-r border-gray-200 dark:border-gray-800 align-top">
                      <p className="font-bold text-gray-900 dark:text-white leading-tight">Analysis and Design of Algorithms</p>
                      <p className="text-[11px] text-gray-500 mt-1">Dr Naira Shah</p>
                    </td>
                    <td className="p-2 align-top bg-purple-50/30 dark:bg-purple-950/20">
                      <div className="space-y-1.5">
                        <div className="pb-1 border-b border-purple-200/60 dark:border-purple-800/60">
                          <p className="font-bold text-gray-900 dark:text-white text-[11px] leading-tight">Bioinformatics</p>
                          <p className="text-[10px] text-gray-500">Dr Najmu Nissa · <span className="font-semibold text-gray-700 dark:text-gray-300">Room-2 AB IV</span></p>
                        </div>
                        <div>
                          <div className="flex items-center gap-1 mb-0.5">
                            <span className="px-1.5 py-0.2 rounded bg-purple-600 text-white text-[8px] font-black">SPLIT</span>
                            <span className="font-bold text-gray-900 dark:text-white text-[11px] leading-tight">Natural Language Processing</span>
                          </div>
                          <p className="text-[10px] text-gray-500">Dr Shimu Firdoos · <span className="font-semibold text-gray-700 dark:text-gray-300">R-24 AB-1</span></p>
                        </div>
                      </div>
                    </td>
                  </tr>

                  {/* Thursday */}
                  <tr className="bg-slate-50/60 dark:bg-slate-900/40">
                    <td className="py-4 px-3 font-extrabold text-gray-800 dark:text-gray-200 text-center border-r border-gray-200 dark:border-gray-800 bg-slate-100/60 dark:bg-slate-800/40">
                      Thu
                    </td>
                    <td colSpan={2} className="p-3 border-r border-gray-200 dark:border-gray-800 align-top bg-emerald-50 dark:bg-emerald-950/30 border-l-4 border-l-emerald-500 shadow-sm">
                      <div className="flex items-center gap-1.5 mb-1">
                        <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-emerald-600 text-white tracking-wider shadow-sm">LAB</span>
                        <span className="font-bold text-gray-900 dark:text-white">Machine Learning</span>
                      </div>
                      <p className="text-[11px] text-gray-500">Dr Nawaz Ali Lone · <span className="font-semibold text-emerald-700 dark:text-emerald-400">Lab 1, DoCS</span></p>
                    </td>
                    <td className="p-3 border-r border-gray-200 dark:border-gray-800 align-top">
                      <p className="font-bold text-gray-900 dark:text-white leading-tight">Data Communication &amp; Networks</p>
                      <p className="text-[11px] text-gray-500 mt-1">Prof. Rumaan Bashir · <span className="font-semibold text-gray-700 dark:text-gray-300">Lab 1, DoCS</span></p>
                    </td>
                    <td className="p-3 border-r border-gray-200 dark:border-gray-800 align-top">
                      <p className="font-bold text-gray-900 dark:text-white leading-tight">Computer Networks</p>
                      <p className="text-[11px] text-gray-500 mt-1">Dr Syed Mohsin Saif · <span className="font-semibold text-gray-700 dark:text-gray-300">R-24 AB-1</span></p>
                    </td>
                    <td className="p-3 text-center border-r border-amber-200 dark:border-amber-900/40 bg-amber-50/70 dark:bg-amber-950/20 font-bold text-amber-700 dark:text-amber-400">
                      LUNCH
                    </td>
                    <td className="p-3 border-r border-gray-200 dark:border-gray-800 align-top">
                      <p className="font-bold text-gray-900 dark:text-white leading-tight">Bioinformatics</p>
                      <p className="text-[11px] text-gray-500 mt-1">Dr Najmu Nissa · <span className="font-semibold text-gray-700 dark:text-gray-300">Sp Room-2 AB IV</span></p>
                    </td>
                    <td className="p-3 border-r border-gray-200 dark:border-gray-800 align-top">
                      <p className="font-bold text-gray-900 dark:text-white leading-tight">Machine Learning</p>
                      <p className="text-[11px] text-gray-500 mt-1">Dr Nawaz Ali Lone · <span className="font-semibold text-gray-700 dark:text-gray-300">R-24 AB-1</span></p>
                    </td>
                    <td className="p-3 align-top">
                      <p className="font-bold text-gray-900 dark:text-white leading-tight">Analysis and Design of Algorithms</p>
                      <p className="text-[11px] text-gray-500 mt-1">Dr Naira Shah · <span className="font-semibold text-gray-700 dark:text-gray-300">R-24 AB-1</span></p>
                    </td>
                  </tr>

                  {/* Friday */}
                  <tr className="bg-white dark:bg-slate-900">
                    <td className="py-4 px-3 font-extrabold text-gray-800 dark:text-gray-200 text-center border-r border-gray-200 dark:border-gray-800 bg-slate-100/60 dark:bg-slate-800/40">
                      Fri
                    </td>
                    <td colSpan={2} className="p-3 border-r border-gray-200 dark:border-gray-800 align-top bg-emerald-50 dark:bg-emerald-950/30 border-l-4 border-l-emerald-500 shadow-sm">
                      <div className="flex items-center gap-1.5 mb-1">
                        <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-emerald-600 text-white tracking-wider shadow-sm">LAB</span>
                        <span className="font-bold text-gray-900 dark:text-white">Full Stack Development</span>
                      </div>
                      <p className="text-[11px] text-gray-500">Dr Farooq Ayoub · <span className="font-semibold text-emerald-700 dark:text-emerald-400">Lab 1, DoCS</span></p>
                    </td>
                    <td className="p-3 border-r border-gray-200 dark:border-gray-800 align-top">
                      <p className="font-bold text-gray-900 dark:text-white leading-tight">Data Communication &amp; Networks</p>
                      <p className="text-[11px] text-gray-500 mt-1">Prof. Rumaan Bashir · <span className="font-semibold text-gray-700 dark:text-gray-300">DoCS Lab1</span></p>
                    </td>
                    <td className="p-3 border-r border-gray-200 dark:border-gray-800 align-top">
                      <p className="font-bold text-gray-900 dark:text-white leading-tight">Computer Networks</p>
                      <p className="text-[11px] text-gray-500 mt-1">Dr Syed Mohsin Saif · <span className="font-semibold text-gray-700 dark:text-gray-300">R-24 AB-1</span></p>
                    </td>
                    <td className="p-3 text-center border-r border-amber-200 dark:border-amber-900/40 bg-amber-50/70 dark:bg-amber-950/20 font-bold text-amber-700 dark:text-amber-400">
                      LUNCH
                    </td>
                    <td className="p-3 border-r border-gray-200 dark:border-gray-800 align-top">
                      <p className="font-bold text-gray-900 dark:text-white leading-tight">Natural Language Processing</p>
                      <p className="text-[11px] text-gray-500 mt-1">Dr Shimu Firdoos · <span className="font-semibold text-gray-700 dark:text-gray-300">R-24 AB-1</span></p>
                    </td>
                    <td className="p-3 border-r border-gray-200 dark:border-gray-800 align-top">
                      <p className="font-bold text-gray-900 dark:text-white leading-tight">Full Stack Development</p>
                      <p className="text-[11px] text-gray-500 mt-1">Dr Farooq Ayoub · <span className="font-semibold text-gray-700 dark:text-gray-300">R-24 AB-1</span></p>
                    </td>
                    <td className="p-3 align-top">
                      <p className="font-bold text-gray-900 dark:text-white leading-tight">Open Source Technologies</p>
                      <p className="text-[11px] text-gray-500 mt-1">Dr Naira Shah · <span className="font-semibold text-gray-700 dark:text-gray-300">R-24 AB-1</span></p>
                    </td>
                  </tr>
                </tbody>
              </table>
            ) : isMitSem3 ? (
              // -------------------------------------------------------------
              // MIT SEMESTER 3RD TABLE (Autumn 2026 Official Layout)
              // -------------------------------------------------------------
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="bg-slate-900 text-white text-center">
                    <th className="py-4 px-3 font-extrabold uppercase text-[11px] border-r border-slate-800 w-20">
                      DAY /<br />PERIOD
                    </th>
                    <th colSpan={2} className="py-4 px-3 font-bold border-r border-slate-800 bg-emerald-950/60 text-emerald-200">
                      <div className="flex items-center justify-center gap-1.5">
                        <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-emerald-600 text-white tracking-wider shadow-sm">LAB</span>
                        <span>PERIOD 1 &amp; 2 (LAB)</span>
                      </div>
                      <span className="block text-[10px] font-normal text-emerald-300 mt-0.5">
                        9:10 AM–11:10 AM
                      </span>
                    </th>
                    <th className="py-4 px-3 font-bold border-r border-slate-800">
                      PERIOD 3
                      <span className="block text-[10px] font-normal text-blue-200 mt-0.5">
                        11:10 AM–12:10 PM
                      </span>
                    </th>
                    <th className="py-4 px-3 font-bold border-r border-slate-800">
                      PERIOD 4
                      <span className="block text-[10px] font-normal text-blue-200 mt-0.5">
                        12:10 PM–1:10 PM
                      </span>
                    </th>
                    <th className="py-4 px-3 font-bold bg-amber-600 text-white border-r border-amber-700 w-24">
                      LUNCH
                      <span className="block text-[10px] font-normal text-amber-100 mt-0.5">
                        1:10 PM–1:55 PM
                      </span>
                    </th>
                    <th className="py-4 px-3 font-bold border-r border-slate-800">
                      PERIOD 5
                      <span className="block text-[10px] font-normal text-blue-200 mt-0.5">
                        1:55 PM–2:55 PM
                      </span>
                    </th>
                    <th className="py-4 px-3 font-bold border-r border-slate-800">
                      PERIOD 6
                      <span className="block text-[10px] font-normal text-blue-200 mt-0.5">
                        2:55 PM–3:55 PM
                      </span>
                    </th>
                    <th className="py-4 px-3 font-bold">
                      PERIOD 7
                      <span className="block text-[10px] font-normal text-blue-200 mt-0.5">
                        3:55 PM–4:55 PM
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
                    const p6 = d.slots.find((s) => s.period === 6);
                    const p7 = d.slots.find((s) => s.period === 7);
                    const lab12 = d.slots.find((s) => s.period === "1-2" || s.isLab);

                    return (
                      <tr
                        key={d.day}
                        className={rowIdx % 2 === 0 ? "bg-white dark:bg-slate-900" : "bg-slate-50/60 dark:bg-slate-900/40"}
                      >
                        <td className="py-4 px-3 font-extrabold text-gray-800 dark:text-gray-200 text-center border-r border-gray-200 dark:border-gray-800 bg-slate-100/60 dark:bg-slate-800/40">
                          {d.day}
                        </td>

                        {lab12 ? (
                          <td colSpan={2} className="p-3 border-r border-gray-200 dark:border-gray-800 align-top bg-emerald-50 dark:bg-emerald-950/30 border-l-4 border-l-emerald-500 shadow-sm">
                            <div className="flex items-center gap-1.5 mb-1">
                              <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-emerald-600 text-white tracking-wider shadow-sm">LAB</span>
                              <span className="font-bold text-gray-900 dark:text-white">{lab12.subject}</span>
                            </div>
                            {lab12.teacher && (
                              <p className="text-[11px] text-gray-500">{lab12.teacher} • <span className="font-semibold text-emerald-700 dark:text-emerald-400">{lab12.room}</span></p>
                            )}
                          </td>
                        ) : (
                          <>
                            <td className="p-3 border-r border-gray-200 dark:border-gray-800 align-top">
                              <p className="font-bold text-gray-900 dark:text-white leading-tight">{p1?.subject || "-"}</p>
                              {p1?.teacher && <p className="text-[11px] text-gray-500 mt-1">{p1.teacher} • <span className="font-semibold">{p1.room}</span></p>}
                            </td>
                            <td className="p-3 border-r border-gray-200 dark:border-gray-800 align-top">
                              <p className="font-bold text-gray-900 dark:text-white leading-tight">{p2?.subject || "-"}</p>
                              {p2?.teacher && <p className="text-[11px] text-gray-500 mt-1">{p2.teacher} • <span className="font-semibold">{p2.room}</span></p>}
                            </td>
                          </>
                        )}

                        <td className="p-3 border-r border-gray-200 dark:border-gray-800 align-top">
                          {p3 ? (
                            <>
                              <p className="font-bold text-gray-900 dark:text-white leading-tight">{p3.subject}</p>
                              {p3.teacher && <p className="text-[11px] text-gray-500 mt-1">{p3.teacher} • <span className="font-semibold text-gray-700 dark:text-gray-300">{p3.room}</span></p>}
                            </>
                          ) : (
                            <span className="text-gray-300 dark:text-gray-600 font-light">-</span>
                          )}
                        </td>

                        <td className="p-3 border-r border-gray-200 dark:border-gray-800 align-top">
                          {p4 ? (
                            <>
                              <p className="font-bold text-gray-900 dark:text-white leading-tight">{p4.subject}</p>
                              {p4.teacher && <p className="text-[11px] text-gray-500 mt-1">{p4.teacher} • <span className="font-semibold text-gray-700 dark:text-gray-300">{p4.room}</span></p>}
                            </>
                          ) : (
                            <span className="text-gray-300 dark:text-gray-600 font-light">-</span>
                          )}
                        </td>

                        <td className="p-3 text-center border-r border-amber-200 dark:border-amber-900/40 bg-amber-50/70 dark:bg-amber-950/20 font-bold text-amber-700 dark:text-amber-400">
                          LUNCH
                        </td>

                        <td className="p-3 border-r border-gray-200 dark:border-gray-800 align-top">
                          {p5 ? (
                            <>
                              <p className="font-bold text-gray-900 dark:text-white leading-tight">{p5.subject}</p>
                              {p5.teacher && <p className="text-[11px] text-gray-500 mt-1">{p5.teacher} • <span className="font-semibold text-gray-700 dark:text-gray-300">{p5.room}</span></p>}
                            </>
                          ) : (
                            <span className="text-gray-300 dark:text-gray-600 font-light">-</span>
                          )}
                        </td>

                        <td className="p-3 border-r border-gray-200 dark:border-gray-800 align-top">
                          {p6 ? (
                            <>
                              <p className="font-bold text-gray-900 dark:text-white leading-tight">{p6.subject}</p>
                              {p6.teacher && <p className="text-[11px] text-gray-500 mt-1">{p6.teacher} • <span className="font-semibold text-gray-700 dark:text-gray-300">{p6.room}</span></p>}
                            </>
                          ) : (
                            <span className="text-gray-300 dark:text-gray-600 font-light">-</span>
                          )}
                        </td>

                        <td className="p-3 align-top">
                          {p7 ? (
                            <>
                              <p className="font-bold text-gray-900 dark:text-white leading-tight">{p7.subject}</p>
                              {p7.teacher && <p className="text-[11px] text-gray-500 mt-1">{p7.teacher} • <span className="font-semibold text-gray-700 dark:text-gray-300">{p7.room}</span></p>}
                            </>
                          ) : (
                            <span className="text-gray-300 dark:text-gray-600 font-light">-</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : (
              // -------------------------------------------------------------
              // MCA / MIT SEMESTER 1ST (Or General Course Layout)
              // -------------------------------------------------------------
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
                    const lab = d.slots.find((s) => s.period === "6-7" || s.isLab);

                    return (
                      <tr
                        key={d.day}
                        className={rowIdx % 2 === 0 ? "bg-white dark:bg-slate-900" : "bg-slate-50/60 dark:bg-slate-900/40"}
                      >
                        <td className="py-4 px-3 font-extrabold text-gray-800 dark:text-gray-200 text-center border-r border-gray-200 dark:border-gray-800 bg-slate-100/60 dark:bg-slate-800/40">
                          {d.day}
                        </td>
                        <td className="p-3 border-r border-gray-200 dark:border-gray-800 align-top">
                          <p className="font-bold text-gray-900 dark:text-white leading-tight">{p1?.subject || "-"}</p>
                          {p1?.teacher && (
                            <p className="text-[11px] text-gray-500 mt-1">
                              {p1.teacher} • <span className="font-semibold text-gray-700 dark:text-gray-300">{p1.room}</span>
                            </p>
                          )}
                        </td>
                        <td className="p-3 border-r border-gray-200 dark:border-gray-800 align-top">
                          <p className="font-bold text-gray-900 dark:text-white leading-tight">{p2?.subject || "-"}</p>
                          {p2?.teacher && (
                            <p className="text-[11px] text-gray-500 mt-1">
                              {p2.teacher} {p2.room ? `• ${p2.room}` : ""}
                            </p>
                          )}
                        </td>
                        <td className="p-3 border-r border-gray-200 dark:border-gray-800 align-top">
                          <p className="font-bold text-gray-900 dark:text-white leading-tight">{p3?.subject || "-"}</p>
                          {p3?.teacher && (
                            <p className="text-[11px] text-gray-500 mt-1">
                              {p3.teacher} • <span className="font-semibold text-gray-700 dark:text-gray-300">{p3.room}</span>
                            </p>
                          )}
                        </td>
                        <td className="p-3 border-r border-gray-200 dark:border-gray-800 align-top">
                          <p className="font-bold text-gray-900 dark:text-white leading-tight">{p4?.subject || "-"}</p>
                          {p4?.teacher && (
                            <p className="text-[11px] text-gray-500 mt-1">
                              {p4.teacher} • <span className="font-semibold text-gray-700 dark:text-gray-300">{p4.room}</span>
                            </p>
                          )}
                        </td>
                        <td className="p-3 text-center border-r border-amber-200 dark:border-amber-900/40 bg-amber-50/70 dark:bg-amber-950/20 font-bold text-amber-700 dark:text-amber-400">
                          LUNCH
                        </td>
                        <td className="p-3 border-r border-gray-200 dark:border-gray-800 align-top">
                          <p className="font-bold text-gray-900 dark:text-white leading-tight">{p5?.subject || "-"}</p>
                          {p5?.teacher && (
                            <p className="text-[11px] text-gray-500 mt-1">
                              {p5.teacher} {p5.room ? `• ${p5.room}` : ""}
                            </p>
                          )}
                        </td>
                        <td className="p-3 align-top bg-emerald-50/30 dark:bg-emerald-950/20">
                          {lab ? (
                            <>
                              <div className="flex items-center gap-1.5 mb-1">
                                <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-emerald-600 text-white tracking-wider">
                                  LAB
                                </span>
                                <span className="font-bold text-gray-900 dark:text-white leading-tight">
                                  {lab.subject}
                                </span>
                              </div>
                              {lab.teacher && (
                                <p className="text-[11px] text-gray-500">
                                  {lab.teacher} • <span className="font-semibold text-emerald-700 dark:text-emerald-400">{lab.room}</span>
                                </p>
                              )}
                            </>
                          ) : (
                            <span className="text-gray-400">-</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
