"use client";

import { useEffect, useState } from "react";
import { Clock, MapPin, XCircle, AlertTriangle, RotateCcw, X, Check } from "lucide-react";
import { useSession } from "next-auth/react";
import axios from "axios";
import toast from "react-hot-toast";
import { motion, AnimatePresence } from "framer-motion";

interface UpcomingClass {
  id: string;
  classId: string;
  className: string;
  section: string;
  subject: string;
  room: string | null;
  dayOfWeek?: number;
  dayName?: string;
  startTime: string;
  timeString?: string;
  isCancelled?: boolean;
  cancelReason?: string | null;
  cancelledBy?: string | null;
}

const SHORT_DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function getShortDay(item: UpcomingClass): string {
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

function formatRemaining(milliseconds: number) {
  const totalSeconds = Math.max(0, Math.floor(milliseconds / 1000));
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (days > 0) return `${days}d ${hours}h ${minutes}m`;
  if (hours > 0) return `${hours}h ${minutes}m ${seconds}s`;
  return `${minutes}m ${seconds.toString().padStart(2, "0")}s`;
}

export function UpcomingClassBanner() {
  const { data: session } = useSession();
  const [upcomingClasses, setUpcomingClasses] = useState<UpcomingClass[]>([]);
  const [remaining, setRemaining] = useState<number | null>(null);

  // Cancellation modal state
  const [cancelTargetClass, setCancelTargetClass] = useState<UpcomingClass | null>(null);
  const [cancelReasonPreset, setCancelReasonPreset] = useState("Faculty Sick / Medical Leave");
  const [customReason, setCustomReason] = useState("");
  const [submittingCancel, setSubmittingCancel] = useState(false);

  const userRole = (session?.user as any)?.role;
  const isTeacherOrAdmin = userRole === "TEACHER" || userRole === "HOD" || userRole === "ADMIN";

  const loadUpcomingClass = async () => {
    try {
      const response = await fetch("/api/upcoming-classes", { cache: "no-store" });
      if (!response.ok) throw new Error("Unable to load upcoming class");
      const list = (await response.json()) as UpcomingClass[];
      setUpcomingClasses(list || []);
    } catch (error) {
      console.error("Failed to load upcoming class:", error);
    }
  };

  useEffect(() => {
    loadUpcomingClass();
    const refreshId = window.setInterval(loadUpcomingClass, 30_000);
    return () => {
      window.clearInterval(refreshId);
    };
  }, []);

  const currentClass = upcomingClasses[0] || null;
  const nextClass = upcomingClasses[1] || null;

  const currentDay = currentClass ? getShortDay(currentClass) : "";
  const nextDay = nextClass ? getShortDay(nextClass) : "";

  useEffect(() => {
    if (!currentClass) {
      setRemaining(null);
      return;
    }

    const updateRemaining = () => {
      const difference = new Date(currentClass.startTime).getTime() - Date.now();
      setRemaining(difference);
      if (difference <= 0) {
        setUpcomingClasses((prev) => prev.slice(1));
      }
    };

    updateRemaining();
    const timerId = window.setInterval(updateRemaining, 1000);
    return () => window.clearInterval(timerId);
  }, [currentClass]);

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

      toast.success(res.data?.message || "Class cancelled for today. Enrolled students notified.");
      setCancelTargetClass(null);
      setCustomReason("");
      loadUpcomingClass();
    } catch (err: any) {
      toast.error(err?.response?.data?.error || "Failed to cancel class");
    } finally {
      setSubmittingCancel(false);
    }
  };

  const handleUndoCancelClass = async (targetClass: UpcomingClass) => {
    const dateStr = targetClass.startTime.split("T")[0];
    try {
      const res = await axios.delete(`/api/classes/cancel?classId=${targetClass.classId}&date=${dateStr}`);
      toast.success(res.data?.message || "Class restored. Scheduled as normal.");
      loadUpcomingClass();
    } catch (err: any) {
      toast.error(err?.response?.data?.error || "Failed to resume class");
    }
  };

  if (!currentClass || remaining === null) return null;

  return (
    <>
      <div
        className={`w-full rounded-2xl shadow-lg p-4 sm:p-5 transition-colors ${
          currentClass.isCancelled
            ? "bg-red-50/90 dark:bg-red-950/40 border-2 border-red-300 dark:border-red-800"
            : "bg-white/95 dark:bg-slate-900/95 border border-blue-200 dark:border-blue-800"
        }`}
      >
        {/* Primary Upcoming Class */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`text-xs font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full ${
                  currentClass.isCancelled
                    ? "bg-red-100 text-red-800 dark:bg-red-900/60 dark:text-red-200"
                    : "bg-blue-50 text-blue-600 dark:bg-blue-900/40 dark:text-blue-400"
                }`}
              >
                {currentClass.isCancelled ? "Class Cancelled" : "Upcoming Class"}
              </span>

              {currentDay && (
                <span
                  className={`text-xs font-bold px-2 py-0.5 rounded-md ${
                    currentClass.isCancelled
                      ? "text-red-800 dark:text-red-300 bg-red-100 dark:bg-red-950/80"
                      : "text-blue-700 dark:text-blue-300 bg-blue-100/70 dark:bg-blue-950/70"
                  }`}
                >
                  {currentDay}
                </span>
              )}

              {currentClass.timeString && (
                <span className="text-xs font-semibold text-gray-500 dark:text-gray-400">
                  {currentClass.timeString}
                </span>
              )}

              {currentClass.isCancelled && (
                <span className="text-[11px] font-bold text-red-700 dark:text-red-300 bg-red-200/80 dark:bg-red-900/60 px-2 py-0.5 rounded-full flex items-center gap-1">
                  <XCircle className="w-3 h-3" />
                  Cancelled for Today
                </span>
              )}
            </div>

            <h2
              className={`text-lg sm:text-xl font-extrabold mt-1.5 truncate ${
                currentClass.isCancelled
                  ? "text-red-900 dark:text-red-200 line-through opacity-85"
                  : "text-gray-900 dark:text-white"
              }`}
            >
              {currentClass.subject}
            </h2>

            <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-gray-600 dark:text-gray-300 mt-0.5">
              <span>{currentClass.className}</span>
              <span>•</span>
              <span>Section {currentClass.section}</span>
              {currentClass.room && (
                <>
                  <span>•</span>
                  <span className="inline-flex items-center gap-1 font-semibold text-blue-600 dark:text-blue-400">
                    <MapPin className="w-3.5 h-3.5" />
                    Room: {currentClass.room}
                  </span>
                </>
              )}
            </div>

            {/* Cancellation reason banner */}
            {currentClass.isCancelled && currentClass.cancelReason && (
              <div className="mt-2 text-xs text-red-700 dark:text-red-300 bg-white/70 dark:bg-red-950/80 p-2 rounded-xl border border-red-200 dark:border-red-800 flex items-start gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-red-500 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold">Cancellation Reason: </span>
                  <span>{currentClass.cancelReason}</span>
                  {currentClass.cancelledBy && (
                    <span className="text-[11px] text-gray-500 dark:text-gray-400 block mt-0.5">
                      (Cancelled by {currentClass.cancelledBy})
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Right Action / Countdown Block */}
          <div className="flex items-center gap-2.5 shrink-0">
            {currentClass.isCancelled ? (
              <div className="flex flex-col sm:items-end gap-1.5">
                <div className="flex items-center gap-2 bg-red-100 dark:bg-red-900/50 border border-red-200 dark:border-red-800 px-3.5 py-2 rounded-xl text-red-700 dark:text-red-300">
                  <XCircle className="w-4 h-4 text-red-600" />
                  <span className="text-xs font-bold uppercase tracking-wider">No Lecture Today</span>
                </div>

                {isTeacherOrAdmin && (
                  <button
                    onClick={() => handleUndoCancelClass(currentClass)}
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
                      {formatRemaining(remaining)}
                    </p>
                  </div>
                </div>

                {/* Cancel Class Button for Teachers */}
                {isTeacherOrAdmin && (
                  <button
                    onClick={() => {
                      setCancelTargetClass(currentClass);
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

        {/* Following Class / Next Class Time */}
        {nextClass && (
          <div className="mt-3.5 pt-3 border-t border-gray-100 dark:border-gray-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2 py-0.5 rounded-md bg-purple-50 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300 font-bold text-[10px] uppercase tracking-wider">
                Following Class
              </span>
              <span
                className={`font-bold ${
                  nextClass.isCancelled
                    ? "line-through text-red-600 dark:text-red-400"
                    : "text-gray-800 dark:text-gray-200"
                }`}
              >
                {nextClass.subject}
              </span>
              <span className="text-gray-500 dark:text-gray-400">
                ({nextClass.className} • Sec {nextClass.section})
              </span>
              {nextClass.isCancelled && (
                <span className="text-[10px] font-bold text-red-600 dark:text-red-400 bg-red-100 dark:bg-red-950/80 px-2 py-0.5 rounded-full">
                  Cancelled
                </span>
              )}
            </div>

            <div className="flex items-center gap-2.5 text-gray-600 dark:text-gray-300 flex-shrink-0">
              {nextDay && (
                <span className="font-bold text-[11px] text-purple-700 dark:text-purple-300 bg-purple-100/70 dark:bg-purple-950/60 px-2 py-0.5 rounded">
                  {nextDay}
                </span>
              )}
              {nextClass.timeString && (
                <span className="font-semibold bg-gray-100 dark:bg-slate-800 px-2 py-0.5 rounded">
                  {nextClass.timeString}
                </span>
              )}
              {nextClass.room && (
                <span className="flex items-center gap-1 text-gray-500 dark:text-gray-400 font-medium">
                  <MapPin className="w-3 h-3 text-gray-400" />
                  {nextClass.room}
                </span>
              )}

              {/* Cancel button for following class if teacher */}
              {isTeacherOrAdmin && (
                nextClass.isCancelled ? (
                  <button
                    onClick={() => handleUndoCancelClass(nextClass)}
                    className="text-[11px] font-bold text-blue-600 dark:text-blue-400 hover:underline ml-1"
                  >
                    Resume
                  </button>
                ) : (
                  <button
                    onClick={() => {
                      setCancelTargetClass(nextClass);
                      setCancelReasonPreset("Faculty Sick / Medical Leave");
                      setCustomReason("");
                    }}
                    className="text-[11px] font-semibold text-red-600 hover:text-red-700 dark:text-red-400 hover:underline ml-1 flex items-center gap-0.5"
                  >
                    <XCircle className="w-3 h-3" />
                    Cancel
                  </button>
                )
              )}
            </div>
          </div>
        )}
      </div>

      {/* CANCEL CLASS MODAL */}
      <AnimatePresence>
        {cancelTargetClass && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white dark:bg-slate-900 rounded-2xl shadow-xl max-w-md w-full p-6 border border-gray-200 dark:border-gray-800 relative"
            >
              <button
                onClick={() => setCancelTargetClass(null)}
                className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="w-12 h-12 rounded-xl bg-red-100 dark:bg-red-950/60 text-red-600 mx-auto flex items-center justify-center mb-4">
                <AlertTriangle className="w-6 h-6" />
              </div>

              <h3 className="text-xl font-bold text-gray-900 dark:text-white text-center mb-1">
                Cancel Class Session?
              </h3>
              <p className="text-xs text-gray-500 text-center mb-5">
                Enrolled students will be immediately notified that this lecture is cancelled for today.
              </p>

              <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl mb-4 border border-gray-200 dark:border-gray-700">
                <p className="font-bold text-sm text-gray-900 dark:text-white">
                  {cancelTargetClass.subject}
                </p>
                <p className="text-xs text-gray-500">
                  {cancelTargetClass.className} • Section {cancelTargetClass.section} • {cancelTargetClass.timeString}
                </p>
              </div>

              <div className="space-y-3">
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                  Select Reason for Cancellation
                </label>

                <div className="grid grid-cols-1 gap-2">
                  {[
                    "Faculty Sick / Medical Leave",
                    "Official Meeting / University Duty",
                    "Personal Urgent Emergency",
                    "Lecture Rescheduled to Another Date",
                    "Other (Specify below)",
                  ].map((reason) => (
                    <button
                      key={reason}
                      type="button"
                      onClick={() => setCancelReasonPreset(reason)}
                      className={`w-full text-left px-3 py-2 rounded-xl text-xs font-semibold border transition flex items-center justify-between ${
                        cancelReasonPreset === reason
                          ? "bg-red-50 text-red-800 border-red-300 dark:bg-red-950/50 dark:text-red-200 dark:border-red-800 shadow-xs"
                          : "border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-slate-800"
                      }`}
                    >
                      <span>{reason}</span>
                      {cancelReasonPreset === reason && <Check className="w-4 h-4 text-red-600 shrink-0" />}
                    </button>
                  ))}
                </div>

                {cancelReasonPreset === "Other (Specify below)" && (
                  <textarea
                    rows={2}
                    placeholder="Enter custom cancellation reason for students..."
                    value={customReason}
                    onChange={(e) => setCustomReason(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-gray-700 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-red-500 dark:bg-slate-800 dark:text-white"
                  />
                )}

                <div className="flex gap-3 pt-3">
                  <button
                    type="button"
                    onClick={() => setCancelTargetClass(null)}
                    className="flex-1 py-2.5 border border-gray-300 dark:border-gray-700 rounded-xl text-xs font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-slate-800 transition"
                  >
                    Keep Class
                  </button>
                  <button
                    type="button"
                    disabled={submittingCancel}
                    onClick={handleConfirmCancelClass}
                    className="flex-1 py-2.5 bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold shadow-md hover:shadow-lg transition flex items-center justify-center gap-1.5"
                  >
                    <XCircle className="w-4 h-4" />
                    {submittingCancel ? "Cancelling..." : "Confirm Cancellation"}
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
