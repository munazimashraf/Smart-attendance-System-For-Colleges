"use client";

import { useEffect, useState } from "react";
import { Clock, MapPin } from "lucide-react";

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
  const [upcomingClasses, setUpcomingClasses] = useState<UpcomingClass[]>([]);
  const [remaining, setRemaining] = useState<number | null>(null);

  useEffect(() => {
    let active = true;

    const loadUpcomingClass = async () => {
      try {
        const response = await fetch("/api/upcoming-classes", { cache: "no-store" });
        if (!response.ok) throw new Error("Unable to load upcoming class");
        const list = (await response.json()) as UpcomingClass[];
        if (active) setUpcomingClasses(list || []);
      } catch (error) {
        console.error("Failed to load upcoming class:", error);
      }
    };

    loadUpcomingClass();
    const refreshId = window.setInterval(loadUpcomingClass, 60_000);
    return () => {
      active = false;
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

  if (!currentClass || remaining === null) return null;

  return (
    <div className="w-full bg-white/95 dark:bg-slate-900/95 border border-blue-200 dark:border-blue-800 rounded-2xl shadow-lg p-4 sm:p-5">
      {/* Primary Upcoming Class */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/40 px-2.5 py-0.5 rounded-full">
              Upcoming Class
            </span>
            {currentDay && (
              <span className="text-xs font-bold text-blue-700 dark:text-blue-300 bg-blue-100/70 dark:bg-blue-950/70 px-2 py-0.5 rounded-md">
                {currentDay}
              </span>
            )}
            {currentClass.timeString && (
              <span className="text-xs font-semibold text-gray-500 dark:text-gray-400">
                {currentClass.timeString}
              </span>
            )}
          </div>

          <h2 className="text-lg sm:text-xl font-extrabold text-gray-900 dark:text-white mt-1.5">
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
        </div>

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
      </div>

      {/* Following Class / Next Class Time */}
      {nextClass && (
        <div className="mt-3.5 pt-3 border-t border-gray-100 dark:border-gray-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2 py-0.5 rounded-md bg-purple-50 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300 font-bold text-[10px] uppercase tracking-wider">
              Following Class
            </span>
            <span className="font-bold text-gray-800 dark:text-gray-200">
              {nextClass.subject}
            </span>
            <span className="text-gray-500 dark:text-gray-400">
              ({nextClass.className} • Sec {nextClass.section})
            </span>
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
          </div>
        </div>
      )}
    </div>
  );
}
