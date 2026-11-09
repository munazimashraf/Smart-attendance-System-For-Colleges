"use client";

import { useEffect, useState } from "react";
import { Clock, MapPin } from "lucide-react";

interface UpcomingClass {
  classId: string;
  className: string;
  section: string;
  subject: string;
  room: string | null;
  startTime: string;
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
  const [upcomingClass, setUpcomingClass] = useState<UpcomingClass | null>(null);
  const [remaining, setRemaining] = useState<number | null>(null);

  useEffect(() => {
    let active = true;

    const loadUpcomingClass = async () => {
      try {
        const response = await fetch("/api/upcoming-classes", { cache: "no-store" });
        if (!response.ok) throw new Error("Unable to load upcoming class");
        const classes = (await response.json()) as UpcomingClass[];
        if (active) setUpcomingClass(classes[0] || null);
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

  useEffect(() => {
    if (!upcomingClass) {
      setRemaining(null);
      return;
    }

    const updateRemaining = () => {
      const difference = new Date(upcomingClass.startTime).getTime() - Date.now();
      setRemaining(difference);
      if (difference <= 0) {
        setUpcomingClass(null);
      }
    };

    updateRemaining();
    const timerId = window.setInterval(updateRemaining, 1000);
    return () => window.clearInterval(timerId);
  }, [upcomingClass]);

  if (!upcomingClass || remaining === null) return null;

  return (
    <div className="w-full bg-white/95 dark:bg-slate-900/95 border border-blue-200 dark:border-blue-800 rounded-2xl shadow-lg p-4 sm:p-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-blue-600 dark:text-blue-400">
            Upcoming class
          </p>
          <h2 className="text-lg sm:text-xl font-bold text-gray-900 dark:text-white mt-1">
            {upcomingClass.subject}
          </h2>
          <p className="text-sm text-gray-600 dark:text-gray-300">
            {upcomingClass.className} • Section {upcomingClass.section}
            {upcomingClass.room ? ` • ${upcomingClass.room}` : ""}
          </p>
        </div>
        <div className="flex items-center gap-2 text-blue-700 dark:text-blue-300">
          <Clock className="w-5 h-5" />
          <div>
            <p className="text-xs text-gray-500 dark:text-gray-400">Starts in</p>
            <p className="text-xl font-bold tabular-nums">{formatRemaining(remaining)}</p>
          </div>
        </div>
      </div>
      {upcomingClass.room && (
        <p className="flex items-center gap-1 text-xs text-gray-500 dark:text-gray-400 mt-3">
          <MapPin className="w-3.5 h-3.5" />
          Room: {upcomingClass.room}
        </p>
      )}
    </div>
  );
}
