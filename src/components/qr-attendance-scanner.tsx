"use client";

import { useEffect, useRef, useState } from "react";
import {
  QrCode,
  CheckCircle,
  AlertCircle,
  Loader,
  User,
  BookOpen,
  Calendar,
  Check,
} from "lucide-react";
import toast from "react-hot-toast";
import { attendanceApi } from "@/lib/api";
import axios from "axios";

function getDeviceId(): string {
  if (typeof window === "undefined") return "browser-device";
  const key = "attendance_device_id";
  try {
    let deviceId = window.localStorage?.getItem(key);
    if (!deviceId) {
      if (typeof window.crypto !== "undefined" && typeof window.crypto.randomUUID === "function") {
        deviceId = window.crypto.randomUUID();
      } else {
        deviceId = "dev-" + Math.random().toString(36).substring(2, 12) + "-" + Date.now().toString(36);
      }
      try {
        window.localStorage?.setItem(key, deviceId);
      } catch {
        // ignore private browsing localStorage restriction
      }
    }
    return deviceId;
  } catch {
    return "dev-" + Math.random().toString(36).substring(2, 12);
  }
}

interface AttendanceResult {
  studentName: string;
  rollNumber: string;
  isRegistered?: boolean;
  className: string;
  subject: string;
  section: string;
  semester: number | string;
  classRegisteredDate: string;
}

export function QrAttendanceScanner({ sessionToken }: { sessionToken?: string }) {
  const scannerRef = useRef<any>(null);
  const [activeToken, setActiveToken] = useState<string | null>(sessionToken || null);
  const [rollNumber, setRollNumber] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<AttendanceResult | null>(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [cameraActive, setCameraActive] = useState(!sessionToken);

  // Live lookup states
  const [fetchedStudentName, setFetchedStudentName] = useState<string | null>(null);
  const [isLookingUp, setIsLookingUp] = useState(false);
  const lookupTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (sessionToken) {
      setActiveToken(sessionToken);
      setCameraActive(false);
    }
  }, [sessionToken]);

  // Debounced auto-fetch student name as the roll number is typed
  useEffect(() => {
    if (!rollNumber || rollNumber.trim().length < 2) {
      setFetchedStudentName(null);
      setIsLookingUp(false);
      return;
    }

    if (lookupTimeoutRef.current) {
      clearTimeout(lookupTimeoutRef.current);
    }

    lookupTimeoutRef.current = setTimeout(async () => {
      try {
        setIsLookingUp(true);
        const res = await axios.get(
          `/api/attendance/lookup?rollNumber=${encodeURIComponent(rollNumber.trim())}`
        );
        if (res.data?.found && res.data?.student?.name) {
          setFetchedStudentName(res.data.student.name);
        } else {
          setFetchedStudentName(null);
        }
      } catch {
        setFetchedStudentName(null);
      } finally {
        setIsLookingUp(false);
      }
    }, 400);

    return () => {
      if (lookupTimeoutRef.current) clearTimeout(lookupTimeoutRef.current);
    };
  }, [rollNumber]);

  // Start in-browser camera scanner only if activeToken is not provided
  useEffect(() => {
    if (!cameraActive || activeToken) return;

    let active = true;
    let scannerInstance: any = null;

    const startScanner = async () => {
      try {
        const { Html5Qrcode } = await import("html5-qrcode");
        const scanner = new Html5Qrcode("attendance-qr-reader");
        scannerInstance = scanner;
        scannerRef.current = scanner;

        await scanner.start(
          { facingMode: "environment" },
          {
            fps: 10,
            qrbox: { width: 250, height: 250 },
          },
          (decodedText: string) => {
            if (!active) return;
            try {
              let token = decodedText;
              if (decodedText.includes("session=")) {
                const url = new URL(decodedText, window.location.origin);
                token = url.searchParams.get("session") || decodedText;
              }
              setActiveToken(token);
              setCameraActive(false);
              toast.success("Attendance QR code detected!");
              scanner.stop().catch(() => {});
            } catch {
              setActiveToken(decodedText);
              setCameraActive(false);
            }
          },
          () => {}
        );
      } catch (err: any) {
        console.error("Camera start error:", err);
      }
    };

    startScanner();

    return () => {
      active = false;
      if (scannerInstance) {
        scannerInstance.stop().catch(() => {});
      }
    };
  }, [cameraActive, activeToken]);

  const handleSubmitAttendance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeToken) {
      toast.error("Please scan an attendance QR code first");
      return;
    }

    if (!rollNumber.trim()) {
      toast.error("Please enter your roll number");
      return;
    }

    setSubmitting(true);
    setErrorMsg("");

    try {
      const res = await attendanceApi.scanSession(
        activeToken,
        getDeviceId(),
        rollNumber.trim()
      );

      setResult({
        studentName: res.studentName,
        rollNumber: res.rollNumber,
        isRegistered: res.isRegistered,
        className: res.className,
        subject: res.subject,
        section: res.section,
        semester: res.semester,
        classRegisteredDate: res.classRegisteredDate,
      });
      toast.success(res.message || "Attendance recorded successfully!");
    } catch (err: any) {
      const msg =
        err?.response?.data?.error || err?.response?.data?.detail || "Failed to mark attendance";
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  // SUCCESS VIEW
  if (result) {
    return (
      <div className="bg-green-50 dark:bg-green-950/40 border border-green-200 dark:border-green-800 rounded-2xl p-6 text-center space-y-4 shadow-sm">
        <div className="w-16 h-16 bg-green-500 text-white rounded-full flex items-center justify-center mx-auto shadow-md">
          <CheckCircle className="w-10 h-10" />
        </div>
        <div>
          <h3 className="text-xl font-bold text-green-900 dark:text-green-300">
            Attendance Marked Present!
          </h3>
          <p className="text-sm text-green-700 dark:text-green-400 mt-1">
            {result.isRegistered
              ? "Your attendance has been recorded under your registered student profile."
              : "Your roll number has been saved for this session's attendance report."}
          </p>
        </div>

        {/* Fetched Details */}
        <div className="bg-white dark:bg-slate-900 rounded-xl p-4 border border-green-200 dark:border-green-800/60 text-left space-y-2 text-sm">
          <div className="flex items-center gap-2 text-gray-800 dark:text-gray-200">
            <User className="w-4 h-4 text-green-600 flex-shrink-0" />
            <span className="font-semibold">
              {result.studentName && result.studentName !== "-"
                ? result.studentName
                : "Student (Roll Number Saved)"}
            </span>
            <span className="text-gray-500 dark:text-gray-400 font-mono font-bold">
              ({result.rollNumber})
            </span>
          </div>
          <div className="flex items-center gap-2 text-gray-700 dark:text-gray-300">
            <BookOpen className="w-4 h-4 text-blue-600 flex-shrink-0" />
            <span>
              {result.className} {result.section ? `• Sec ${result.section}` : ""} - {result.subject}
            </span>
          </div>
          <div className="flex items-center gap-2 text-gray-600 dark:text-gray-400 text-xs">
            <Calendar className="w-4 h-4 text-purple-600 flex-shrink-0" />
            <span>Semester: {result.semester}</span>
            <span className="mx-1">•</span>
            <span>Registered Class Date: {result.classRegisteredDate}</span>
          </div>
        </div>
      </div>
    );
  }

  // ROLL NUMBER INPUT FORM (When token is detected or passed via URL)
  if (activeToken) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-800 rounded-2xl p-6 space-y-5 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 flex items-center justify-center flex-shrink-0">
            <QrCode className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-gray-900 dark:text-white">QR Code Detected</h3>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Enter your Roll Number to mark your attendance
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmitAttendance} className="space-y-4">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300">
                Student Roll Number *
              </label>
              {isLookingUp && (
                <span className="text-xs text-blue-600 flex items-center gap-1">
                  <Loader className="w-3 h-3 animate-spin" /> Fetching name...
                </span>
              )}
            </div>

            <div className="relative">
              <input
                type="text"
                value={rollNumber}
                onChange={(e) => setRollNumber(e.target.value)}
                placeholder="e.g. MCA-2024-01 or your roll no."
                required
                autoFocus
                className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-slate-800 dark:text-white font-mono text-base font-bold"
              />
            </div>

            {/* Dynamically Fetched Student Name for registered students */}
            {fetchedStudentName && (
              <div className="mt-2 p-2.5 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-xl flex items-center justify-between text-xs text-emerald-800 dark:text-emerald-300 animate-fadeIn">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-6 h-6 rounded-full bg-emerald-200 dark:bg-emerald-900 flex items-center justify-center flex-shrink-0">
                    <Check className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-300" />
                  </div>
                  <div className="truncate">
                    <span className="text-gray-500 text-[10px] uppercase block">Registered Student Name</span>
                    <strong className="text-sm font-bold text-gray-900 dark:text-white truncate">
                      {fetchedStudentName}
                    </strong>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-900/60 font-semibold text-[10px] text-emerald-700 dark:text-emerald-300 flex-shrink-0">
                  Verified
                </span>
              </div>
            )}

            {!fetchedStudentName && !isLookingUp && rollNumber.trim().length >= 3 && (
              <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-1.5 flex items-center gap-1">
                <span>ℹ️</span> If unregistered, your roll number will be saved directly for the attendance report.
              </p>
            )}
          </div>

          {errorMsg && (
            <div className="p-3 bg-red-100 dark:bg-red-900/30 border border-red-300 dark:border-red-800 rounded-lg text-sm text-red-700 dark:text-red-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-semibold rounded-xl transition flex items-center justify-center gap-2 disabled:opacity-50 text-sm shadow-md"
          >
            {submitting ? (
              <>
                <Loader className="w-4 h-4 animate-spin" />
                <span>Recording Attendance...</span>
              </>
            ) : (
              <span>Mark My Attendance</span>
            )}
          </button>
        </form>
      </div>
    );
  }

  // CAMERA SCANNER VIEW (When waiting to scan)
  return (
    <div className="space-y-4">
      <div
        id="attendance-qr-reader"
        className="overflow-hidden rounded-xl border border-gray-200 dark:border-gray-700"
      />
      <div className="p-4 rounded-lg bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 flex items-center gap-3 text-blue-800 dark:text-blue-300 text-sm">
        <QrCode className="w-5 h-5 flex-shrink-0" />
        <span>Point your camera at the teacher&apos;s attendance QR code to scan.</span>
      </div>
    </div>
  );
}
