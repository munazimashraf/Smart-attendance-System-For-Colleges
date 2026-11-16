"use client";

import { useEffect, useState } from "react";
import {
  Clock,
  MapPin,
  XCircle,
  AlertTriangle,
  RotateCcw,
  X,
  Check,
  Edit3,
  QrCode,
  Sparkles,
} from "lucide-react";
import { useSession } from "next-auth/react";
import axios from "axios";
import toast from "react-hot-toast";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";

interface ClassItem {
  id: string;
  classId: string;
  className: string;
  section: string;
  subject: string;
  room: string | null;
  originalRoom?: string | null;
  isRoomOverridden?: boolean;
  roomOverriddenBy?: string | null;
  dayOfWeek?: number;
  dayName?: string;
  startTime: string;
  endTime?: string;
  timeString?: string;
  isCancelled?: boolean;
  cancelReason?: string | null;
  cancelledBy?: string | null;
  isOngoing?: boolean;
  timeRemainingMs?: number;
  totalDurationMinutes?: number;
  elapsedMinutes?: number;
  dateStr?: string;
}

const SHORT_DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function getShortDay(item: ClassItem): string {
  if (item.dayName) return item.dayName;
  if (typeof item.dayOfWeek === "number" && SHORT_DAYS[item.dayOfWeek]) {
    return SHORT_DAYS[item.dayOfWeek];
  }
  const date = new Date(item.startTime);
  if (!isNaN(date.getTime())) {
    return SHORT_DAYS[date.getDay()];
  }
  return "";
}

function formatCountdown(totalSeconds: number): string {
  const sec = Math.max(0, Math.floor(totalSeconds));
  const days = Math.floor(sec / 86400);
  const hours = Math.floor((sec % 86400) / 3600);
  const minutes = Math.floor((sec % 3600) / 60);
  const seconds = sec % 60;

  if (days > 0) return `${days}d ${hours}h ${minutes}m`;
  if (hours > 0) return `${hours}h ${minutes}m ${seconds.toString().padStart(2, "0")}s`;
  return `${minutes}m ${seconds.toString().padStart(2, "0")}s`;
}

export function UpcomingClassBanner() {
  const { data: session } = useSession();
  const [ongoingClass, setOngoingClass] = useState<ClassItem | null>(null);
  const [upcomingClasses, setUpcomingClasses] = useState<ClassItem[]>([]);
  const [ongoingRemainingSec, setOngoingRemainingSec] = useState<number | null>(null);
  const [upcomingRemainingSec, setUpcomingRemainingSec] = useState<number | null>(null);

  // Cancellation modal state
  const [cancelTargetClass, setCancelTargetClass] = useState<ClassItem | null>(null);
  const [cancelReasonPreset, setCancelReasonPreset] = useState("Faculty Sick / Medical Leave");
  const [customReason, setCustomReason] = useState("");
  const [submittingCancel, setSubmittingCancel] = useState(false);

  // Room customization modal state (for today only)
  const [roomModalClass, setRoomModalClass] = useState<ClassItem | null>(null);
  const [customRoomInput, setCustomRoomInput] = useState("");
  const [submittingRoom, setSubmittingRoom] = useState(false);

  const userRole = (session?.user as any)?.role;
  const isTeacherOrAdmin = userRole === "TEACHER" || userRole === "HOD" || userRole === "ADMIN";

  const loadClasses = async () => {
    try {
      const response = await fetch("/api/upcoming-classes", { cache: "no-store" });
      if (!response.ok) throw new Error("Unable to load classes");
      const data = await response.json();

      if (Array.isArray(data)) {
        setUpcomingClasses(data);
        setOngoingClass(null);
      } else {
        setOngoingClass(data.ongoingClass || null);
        setUpcomingClasses(data.upcomingClasses || []);
      }
    } catch (error) {
      console.error("Failed to load classes:", error);
    }
  };

  useEffect(() => {
    loadClasses();
    const refreshId = window.setInterval(loadClasses, 30_000);
    return () => {
      window.clearInterval(refreshId);
    };
  }, []);

  // Ongoing Class 1-second Countdown Ticker
  useEffect(() => {
    if (!ongoingClass?.endTime) {
      setOngoingRemainingSec(null);
      return;
    }

    const tick = () => {
      const remaining = Math.floor((new Date(ongoingClass.endTime!).getTime() - Date.now()) / 1000);
      setOngoingRemainingSec(remaining);
      if (remaining <= 0) {
        loadClasses();
      }
    };

    tick();
    const interval = window.setInterval(tick, 1000);
    return () => window.clearInterval(interval);
  }, [ongoingClass]);

  // Primary Upcoming Class 1-second Countdown Ticker
  const primaryUpcoming = upcomingClasses[0] || null;
  const secondaryUpcoming = upcomingClasses[1] || null;

  useEffect(() => {
    if (!primaryUpcoming?.startTime) {
      setUpcomingRemainingSec(null);
      return;
    }

    const tick = () => {
      const remaining = Math.floor((new Date(primaryUpcoming.startTime).getTime() - Date.now()) / 1000);
      setUpcomingRemainingSec(remaining);
      if (remaining <= 0) {
        loadClasses();
      }
    };

    tick();
    const interval = window.setInterval(tick, 1000);
    return () => window.clearInterval(interval);
  }, [primaryUpcoming]);

  // Handle Cancellation
  const handleConfirmCancelClass = async () => {
    if (!cancelTargetClass) return;
    const finalReason = customReason.trim() ? customReason.trim() : cancelReasonPreset;
    const dateStr = cancelTargetClass.startTime.split("T")[0];

    try {
      setSubmittingCancel(true);
      const res = await axios.post("/api/classes/cancel", {
        classId: cancelTargetClass.classId,
        date: dateStr,
        reason: finalReason,
      });

      toast.success(res.data?.message || "Class cancelled for today.");
      setCancelTargetClass(null);
      setCustomReason("");
      loadClasses();
    } catch (err: any) {
      toast.error(err?.response?.data?.error || "Failed to cancel class");
    } finally {
      setSubmittingCancel(false);
    }
  };

  const handleUndoCancelClass = async (targetClass: ClassItem) => {
    const dateStr = targetClass.startTime.split("T")[0];
    try {
      const res = await axios.delete(`/api/classes/cancel?classId=${targetClass.classId}&date=${dateStr}`);
      toast.success(res.data?.message || "Class restored. Scheduled as normal.");
      loadClasses();
    } catch (err: any) {
      toast.error(err?.response?.data?.error || "Failed to resume class");
    }
  };

  // Handle Room Customization (Today Only)
  const handleSaveRoomOverride = async () => {
    if (!roomModalClass || !customRoomInput.trim()) {
      toast.error("Please enter a valid room number");
      return;
    }

    try {
      setSubmittingRoom(true);
      const dateStr = roomModalClass.startTime.split("T")[0];
      const res = await axios.post("/api/classes/room", {
        classId: roomModalClass.classId,
        room: customRoomInput.trim(),
        date: dateStr,
      });

      toast.success(res.data?.message || "Room updated for today!");
      setRoomModalClass(null);
      setCustomRoomInput("");
      loadClasses();
    } catch (err: any) {
      toast.error(err?.response?.data?.error || "Failed to update room");
    } finally {
      setSubmittingRoom(false);
    }
  };

  const handleResetRoomOverride = async (targetClass: ClassItem) => {
    try {
      setSubmittingRoom(true);
      const dateStr = targetClass.startTime.split("T")[0];
      const res = await axios.delete(`/api/classes/room?classId=${targetClass.classId}&date=${dateStr}`);
      toast.success(res.data?.message || "Room reverted to default schedule.");
      setRoomModalClass(null);
      setCustomRoomInput("");
      loadClasses();
    } catch (err: any) {
      toast.error(err?.response?.data?.error || "Failed to reset room");
    } finally {
      setSubmittingRoom(false);
    }
  };

  if (!ongoingClass && !primaryUpcoming) {
    return null;
  }

  return (
    <div className="w-full space-y-3.5">
      {/* ================= 1. ONGOING CLASS (IF CURRENTLY ACTIVE) ================= */}
      {ongoingClass && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full rounded-2xl shadow-md p-4 sm:p-5 bg-gradient-to-r from-emerald-50 via-teal-50 to-emerald-100/60 dark:from-emerald-950/40 dark:via-teal-950/30 dark:to-emerald-900/30 border-2 border-emerald-400 dark:border-emerald-600 relative overflow-hidden"
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-1">
                {/* Pulsing Live Badge */}
                <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-600 text-white font-black text-xs uppercase tracking-wider rounded-full shadow-xs">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-white"></span>
                  </span>
                  Ongoing Class • Live Now
                </span>

                {ongoingClass.timeString && (
                  <span className="text-xs font-bold text-emerald-800 dark:text-emerald-200 bg-emerald-200/60 dark:bg-emerald-900/60 px-2.5 py-0.5 rounded-md">
                    {ongoingClass.timeString}
                  </span>
                )}

                {ongoingClass.isRoomOverridden && (
                  <span className="text-[11px] font-bold text-amber-800 dark:text-amber-200 bg-amber-100 dark:bg-amber-950/80 border border-amber-300 dark:border-amber-700 px-2.5 py-0.5 rounded-full flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-amber-600" />
                    Room changed for today only
                  </span>
                )}
              </div>

              <h2 className="text-lg sm:text-2xl font-black text-emerald-950 dark:text-emerald-50 truncate mt-1">
                {ongoingClass.subject}
              </h2>

              <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-emerald-900/80 dark:text-emerald-200/90 mt-1">
                <span className="font-semibold">{ongoingClass.className}</span>
                <span>•</span>
                <span>Section {ongoingClass.section}</span>
                <span>•</span>
                <span className="inline-flex items-center gap-1 font-bold text-emerald-700 dark:text-emerald-300">
                  <MapPin className="w-3.5 h-3.5" />
                  Room: {ongoingClass.room || "TBA"}
                </span>

                {/* Teacher Customize Room Button */}
                {isTeacherOrAdmin && (
                  <button
                    onClick={() => {
                      setRoomModalClass(ongoingClass);
                      setCustomRoomInput(ongoingClass.room || "");
                    }}
                    className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-bold bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700 rounded-lg hover:bg-emerald-50 dark:hover:bg-slate-700 transition ml-1"
                    title="Change room number for today's class only"
                  >
                    <Edit3 className="w-3 h-3" />
                    Change Room (Today)
                  </button>
                )}
              </div>
            </div>

            {/* Right: Live Remaining Countdown & Action */}
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <div className="flex items-center gap-3 bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700 px-4 py-2.5 rounded-2xl shadow-xs">
                <Clock className="w-6 h-6 text-emerald-600 dark:text-emerald-400 animate-pulse" />
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                    Time Left In Class
                  </p>
                  <p className="text-xl sm:text-2xl font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
                    {ongoingRemainingSec !== null ? formatCountdown(ongoingRemainingSec) : "Ending soon"}
                  </p>
                </div>
              </div>

              {/* Direct Take Attendance link for Teacher */}
              {isTeacherOrAdmin && (
                <Link
                  href={`/teacher/attendance?classId=${ongoingClass.classId}`}
                  className="inline-flex items-center gap-2 px-4 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-2xl text-xs sm:text-sm shadow-sm transition"
                >
                  <QrCode className="w-4 h-4" />
                  Take Attendance
                </Link>
              )}
            </div>
          </div>
        </motion.div>
      )}

      {/* ================= 2. UPCOMING CLASS (WITH COUNTDOWN) ================= */}
      {primaryUpcoming && (
        <div
          className={`w-full rounded-2xl shadow-sm p-4 sm:p-5 transition-colors ${
            primaryUpcoming.isCancelled
              ? "bg-red-50/90 dark:bg-red-950/40 border-2 border-red-300 dark:border-red-800"
              : "bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-900"
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`text-xs font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full ${
                    primaryUpcoming.isCancelled
                      ? "bg-red-100 text-red-800 dark:bg-red-900/60 dark:text-red-200"
                      : "bg-blue-50 text-blue-600 dark:bg-blue-900/40 dark:text-blue-400"
                  }`}
                >
                  {primaryUpcoming.isCancelled ? "Class Cancelled" : "Upcoming Class"}
                </span>

                {getShortDay(primaryUpcoming) && (
                  <span
                    className={`text-xs font-bold px-2 py-0.5 rounded-md ${
                      primaryUpcoming.isCancelled
                        ? "text-red-800 dark:text-red-300 bg-red-100 dark:bg-red-950/80"
                        : "text-blue-700 dark:text-blue-300 bg-blue-100/70 dark:bg-blue-950/70"
                    }`}
                  >
                    {getShortDay(primaryUpcoming)}
                  </span>
                )}

                {primaryUpcoming.timeString && (
                  <span className="text-xs font-semibold text-gray-500 dark:text-gray-400">
                    {primaryUpcoming.timeString}
                  </span>
                )}

                {primaryUpcoming.isRoomOverridden && (
                  <span className="text-[11px] font-bold text-amber-700 dark:text-amber-300 bg-amber-100 dark:bg-amber-950/80 px-2 py-0.5 rounded-full flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-amber-600" />
                    Room changed for today
                  </span>
                )}

                {primaryUpcoming.isCancelled && (
                  <span className="text-[11px] font-bold text-red-700 dark:text-red-300 bg-red-200/80 dark:bg-red-900/60 px-2 py-0.5 rounded-full flex items-center gap-1">
                    <XCircle className="w-3 h-3" />
                    Cancelled for Today
                  </span>
                )}
              </div>

              <h2
                className={`text-lg sm:text-xl font-extrabold mt-1.5 truncate ${
                  primaryUpcoming.isCancelled
                    ? "text-red-900 dark:text-red-200 line-through opacity-85"
                    : "text-gray-900 dark:text-white"
                }`}
              >
                {primaryUpcoming.subject}
              </h2>

              <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-gray-600 dark:text-gray-300 mt-0.5">
                <span>{primaryUpcoming.className}</span>
                <span>•</span>
                <span>Section {primaryUpcoming.section}</span>
                {primaryUpcoming.room && (
                  <>
                    <span>•</span>
                    <span className="inline-flex items-center gap-1 font-semibold text-blue-600 dark:text-blue-400">
                      <MapPin className="w-3.5 h-3.5" />
                      Room: {primaryUpcoming.room}
                    </span>
                  </>
                )}

                {/* Teacher Customize Room Button */}
                {isTeacherOrAdmin && (
                  <button
                    onClick={() => {
                      setRoomModalClass(primaryUpcoming);
                      setCustomRoomInput(primaryUpcoming.room || "");
                    }}
                    className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/50 rounded transition"
                    title="Change room number for today only"
                  >
                    <Edit3 className="w-3 h-3" />
                    Change Room (Today)
                  </button>
                )}
              </div>

              {/* Cancellation reason banner */}
              {primaryUpcoming.isCancelled && primaryUpcoming.cancelReason && (
                <div className="mt-2 text-xs text-red-700 dark:text-red-300 bg-white/70 dark:bg-red-950/80 p-2 rounded-xl border border-red-200 dark:border-red-800 flex items-start gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-red-500 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold">Cancellation Reason: </span>
                    <span>{primaryUpcoming.cancelReason}</span>
                    {primaryUpcoming.cancelledBy && (
                      <span className="text-[11px] text-gray-500 dark:text-gray-400 block mt-0.5">
                        (Cancelled by {primaryUpcoming.cancelledBy})
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Right: Live Starts-In Countdown & Cancel Actions */}
            <div className="flex items-center gap-2.5 shrink-0">
              {primaryUpcoming.isCancelled ? (
                <div className="flex flex-col sm:items-end gap-1.5">
                  <div className="flex items-center gap-2 bg-red-100 dark:bg-red-900/50 border border-red-200 dark:border-red-800 px-3.5 py-2 rounded-xl text-red-700 dark:text-red-300">
                    <XCircle className="w-4 h-4 text-red-600" />
                    <span className="text-xs font-bold uppercase tracking-wider">No Lecture Today</span>
                  </div>

                  {isTeacherOrAdmin && (
                    <button
                      onClick={() => handleUndoCancelClass(primaryUpcoming)}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-gray-600 dark:text-gray-300 hover:text-blue-600 dark:hover:text-blue-400 hover:underline pt-0.5"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Undo / Resume Class
                    </button>
                  )}
                </div>
              ) : (
                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2">
                  <div className="flex items-center gap-3 bg-blue-50/70 dark:bg-blue-950/40 border border-blue-100 dark:border-blue-900/50 px-4 py-2.5 rounded-2xl text-blue-700 dark:text-blue-300 w-fit">
                    <Clock className="w-5 h-5 flex-shrink-0 animate-pulse text-blue-600 dark:text-blue-400" />
                    <div>
                      <p className="text-[11px] uppercase tracking-wider font-semibold text-gray-500 dark:text-gray-400">
                        Starts In
                      </p>
                      <p className="text-lg sm:text-xl font-extrabold tabular-nums tracking-tight">
                        {upcomingRemainingSec !== null ? formatCountdown(upcomingRemainingSec) : "Calculating..."}
                      </p>
                    </div>
                  </div>

                  {/* Cancel Class Button for Teachers */}
                  {isTeacherOrAdmin && (
                    <button
                      onClick={() => {
                        setCancelTargetClass(primaryUpcoming);
                        setCancelReasonPreset("Faculty Sick / Medical Leave");
                        setCustomReason("");
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-2 bg-red-50 hover:bg-red-100 dark:bg-red-950/40 dark:hover:bg-red-950/70 border border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-300 rounded-xl text-xs font-bold transition shadow-xs"
                      title="Cancel today's class session"
                    >
                      <XCircle className="w-3.5 h-3.5 text-red-500" />
                      <span>Cancel Class</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Following Class (Sub-row) */}
          {secondaryUpcoming && (
            <div className="mt-3.5 pt-3 border-t border-gray-100 dark:border-gray-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2 py-0.5 rounded-md bg-purple-50 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300 font-bold text-[10px] uppercase tracking-wider">
                  Next Upcoming
                </span>
                <span
                  className={`font-bold ${
                    secondaryUpcoming.isCancelled
                      ? "line-through text-red-600 dark:text-red-400"
                      : "text-gray-800 dark:text-gray-200"
                  }`}
                >
                  {secondaryUpcoming.subject}
                </span>
                <span className="text-gray-500 dark:text-gray-400">
                  ({secondaryUpcoming.className} • Sec {secondaryUpcoming.section})
                </span>
                {secondaryUpcoming.isCancelled && (
                  <span className="text-[10px] font-bold text-red-600 dark:text-red-400 bg-red-100 dark:bg-red-950/80 px-2 py-0.5 rounded-full">
                    Cancelled
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2.5 text-gray-600 dark:text-gray-300 flex-shrink-0">
                {getShortDay(secondaryUpcoming) && (
                  <span className="font-bold text-[11px] text-purple-700 dark:text-purple-300 bg-purple-100/70 dark:bg-purple-950/60 px-2 py-0.5 rounded">
                    {getShortDay(secondaryUpcoming)}
                  </span>
                )}
                {secondaryUpcoming.timeString && (
                  <span className="font-semibold bg-gray-100 dark:bg-slate-800 px-2 py-0.5 rounded">
                    {secondaryUpcoming.timeString}
                  </span>
                )}
                {secondaryUpcoming.room && (
                  <span className="flex items-center gap-1 text-gray-500 dark:text-gray-400 font-medium">
                    <MapPin className="w-3 h-3 text-gray-400" />
                    {secondaryUpcoming.room}
                  </span>
                )}

                {/* Cancel button for following class if teacher */}
                {isTeacherOrAdmin && (
                  secondaryUpcoming.isCancelled ? (
                    <button
                      onClick={() => handleUndoCancelClass(secondaryUpcoming)}
                      className="text-[11px] font-bold text-blue-600 dark:text-blue-400 hover:underline ml-1"
                    >
                      Resume
                    </button>
                  ) : (
                    <button
                      onClick={() => {
                        setCancelTargetClass(secondaryUpcoming);
                        setCancelReasonPreset("Faculty Sick / Medical Leave");
                        setCustomReason("");
                      }}
                      className="text-[11px] font-semibold text-red-600 dark:text-red-400 hover:underline ml-1"
                    >
                      Cancel
                    </button>
                  )
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================= 3. MODAL: CUSTOMIZE ROOM (TODAY ONLY) ================= */}
      <AnimatePresence>
        {roomModalClass && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white dark:bg-slate-900 rounded-2xl shadow-xl max-w-md w-full p-6 border border-gray-200 dark:border-gray-800"
            >
              <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-gray-800">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-xl bg-blue-100 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400">
                    <MapPin className="w-5 h-5" />
                  </div>
                  <h3 className="text-base font-bold text-gray-900 dark:text-white">
                    Customize Classroom (Today Only)
                  </h3>
                </div>
                <button
                  onClick={() => setRoomModalClass(null)}
                  className="p-1 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="py-4 space-y-3">
                <div className="p-3 bg-blue-50/70 dark:bg-blue-950/30 rounded-xl border border-blue-100 dark:border-blue-900/40 text-xs text-blue-900 dark:text-blue-200">
                  <p className="font-bold">{roomModalClass.subject}</p>
                  <p className="text-[11px] text-blue-700 dark:text-blue-300 mt-0.5">
                    {roomModalClass.className} • Section {roomModalClass.section}
                  </p>
                  <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-1">
                    Standard Timetable Room:{" "}
                    <strong>{roomModalClass.originalRoom || roomModalClass.room || "TBA"}</strong>
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                    Enter Temporary Room Number for Today:
                  </label>
                  <input
                    type="text"
                    value={customRoomInput}
                    onChange={(e) => setCustomRoomInput(e.target.value)}
                    placeholder="e.g. Lab 2, Room 304, Seminar Hall"
                    className="w-full px-3.5 py-2.5 text-sm border border-gray-300 dark:border-gray-700 rounded-xl dark:bg-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-1.5">
                    💡 This change only applies to today&apos;s session. Tomorrow it will automatically revert back to the regular room.
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-2 pt-2">
                <button
                  onClick={handleSaveRoomOverride}
                  disabled={submittingRoom || !customRoomInput.trim()}
                  className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-xs sm:text-sm shadow-sm transition disabled:opacity-50"
                >
                  {submittingRoom ? "Saving..." : "Save Room for Today"}
                </button>

                {roomModalClass.isRoomOverridden && (
                  <button
                    onClick={() => handleResetRoomOverride(roomModalClass)}
                    disabled={submittingRoom}
                    className="w-full py-2 bg-slate-100 dark:bg-slate-800 text-gray-700 dark:text-gray-300 hover:bg-slate-200 dark:hover:bg-slate-700 font-semibold rounded-xl text-xs transition"
                  >
                    Revert to Regular Room ({roomModalClass.originalRoom || "Original"})
                  </button>
                )}

                <button
                  onClick={() => setRoomModalClass(null)}
                  className="w-full py-2 text-gray-500 hover:text-gray-700 dark:text-gray-400 text-xs font-medium"
                >
                  Cancel
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ================= 4. MODAL: CANCEL CLASS FOR TODAY ================= */}
      <AnimatePresence>
        {cancelTargetClass && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white dark:bg-slate-900 rounded-2xl shadow-xl max-w-md w-full p-6 border border-gray-200 dark:border-gray-800"
            >
              <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-gray-800">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-xl bg-red-100 text-red-600 dark:bg-red-950/60 dark:text-red-400">
                    <XCircle className="w-5 h-5" />
                  </div>
                  <h3 className="text-base font-bold text-gray-900 dark:text-white">
                    Cancel Lecture for Today
                  </h3>
                </div>
                <button
                  onClick={() => setCancelTargetClass(null)}
                  className="p-1 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="py-4 space-y-4">
                <div className="p-3 bg-red-50/70 dark:bg-red-950/30 rounded-xl border border-red-100 dark:border-red-900/40 text-xs text-red-900 dark:text-red-200">
                  <p className="font-bold">{cancelTargetClass.subject}</p>
                  <p className="text-[11px] text-red-700 dark:text-red-300 mt-0.5">
                    {cancelTargetClass.className} • Section {cancelTargetClass.section} • {cancelTargetClass.timeString}
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-2">
                    Select Cancellation Reason:
                  </label>
                  <div className="space-y-2">
                    {[
                      "Faculty Sick / Medical Leave",
                      "Official Department Meeting",
                      "University Event / Holiday",
                      "Urgent Administrative Duty",
                      "Other / Custom Reason",
                    ].map((preset) => (
                      <label
                        key={preset}
                        onClick={() => setCancelReasonPreset(preset)}
                        className={`flex items-center justify-between p-2.5 rounded-xl border cursor-pointer text-xs transition ${
                          cancelReasonPreset === preset
                            ? "border-red-500 bg-red-50/60 dark:bg-red-950/40 text-red-800 dark:text-red-200 font-bold"
                            : "border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300"
                        }`}
                      >
                        <span>{preset}</span>
                        {cancelReasonPreset === preset && <Check className="w-4 h-4 text-red-600" />}
                      </label>
                    ))}
                  </div>
                </div>

                {cancelReasonPreset === "Other / Custom Reason" && (
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 dark:text-gray-400 mb-1">
                      Enter Custom Reason:
                    </label>
                    <input
                      type="text"
                      value={customReason}
                      onChange={(e) => setCustomReason(e.target.value)}
                      placeholder="e.g. Lab equipment maintenance in progress"
                      className="w-full px-3.5 py-2 text-xs border border-gray-300 dark:border-gray-700 rounded-xl dark:bg-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-red-500"
                    />
                  </div>
                )}
              </div>

              <div className="flex gap-2.5 pt-2">
                <button
                  onClick={() => setCancelTargetClass(null)}
                  className="flex-1 py-2.5 border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-300 rounded-xl text-xs font-semibold hover:bg-gray-50 dark:hover:bg-slate-800 transition"
                >
                  Back
                </button>
                <button
                  onClick={handleConfirmCancelClass}
                  disabled={submittingCancel}
                  className="flex-1 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-bold shadow-sm transition"
                >
                  {submittingCancel ? "Cancelling..." : "Confirm Cancellation"}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
