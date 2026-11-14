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
  Camera,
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
  const [manualTokenInput, setManualTokenInput] = useState("");
  const [rollNumber, setRollNumber] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<AttendanceResult | null>(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [cameraActive, setCameraActive] = useState(false);

  // Live lookup states
  const [fetchedStudentName, setFetchedStudentName] = useState<string | null>(null);
  const [isLookingUp, setIsLookingUp] = useState(false);
  const lookupTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Sync token from prop or window URL params
  useEffect(() => {
    if (sessionToken) {
      setActiveToken(sessionToken);
      setCameraActive(false);
      return;
    }

    if (typeof window !== "undefined") {
      try {
        const urlParams = new URLSearchParams(window.location.search);
        const token = urlParams.get("session");
        if (token) {
          setActiveToken(token);
          setCameraActive(false);
        }
      } catch {}
    }
  }, [sessionToken]);

  // Debounced auto-fetch student name as roll number is typed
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

  // Start in-browser camera scanner only when cameraActive is explicitly enabled
  useEffect(() => {
    if (!cameraActive || activeToken) return;

    let active = true;
    let scannerInstance: any = null;

    const startScanner = async () => {
      try {
        const mod = await import("html5-qrcode");
        const Html5QrcodeClass = (mod as any).Html5Qrcode || (mod as any).default?.Html5Qrcode;

        if (!Html5QrcodeClass) {
          console.warn("Html5Qrcode module not available");
          return;
        }

        const scanner = new Html5QrcodeClass("attendance-qr-reader");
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
        console.warn("Camera start error:", err);
        setCameraActive(false);
        toast.error("Camera access was unavailable or denied. Please enter your roll number directly.");
      }
    };

    startScanner();

    return () => {
      active = false;
      if (scannerInstance) {
        try {
          scannerInstance.stop().catch(() => {});
        } catch {}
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

  // 1. SUCCESS CONFIRMATION VIEW
  if (result) {
    return (
      <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-2xl p-6 text-center space-y-4 shadow-sm">
        <div className="w-16 h-16 bg-emerald-500 text-white rounded-full flex items-center justify-center mx-auto shadow-md">
          <CheckCircle className="w-10 h-10" />
        </div>
        <div>
          <h3 className="text-xl font-bold text-emerald-900 dark:text-emerald-200">
            Attendance Marked Present!
          </h3>
          <p className="text-sm text-emerald-700 dark:text-emerald-400 mt-1">
            {result.isRegistered
              ? "Your attendance has been recorded under your registered student profile."
              : "Your roll number has been saved for this session's attendance report."}
          </p>
        </div>

        {/* Details Card */}
        <div className="bg-white dark:bg-slate-900 rounded-xl p-4 border border-emerald-200 dark:border-emerald-800/60 text-left space-y-2 text-sm shadow-inner">
          <div className="flex items-center gap-2 text-gray-800 dark:text-gray-200">
            <User className="w-4 h-4 text-emerald-600 flex-shrink-0" />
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
            <span>Date: {result.classRegisteredDate}</span>
          </div>
        </div>
      </div>
    );
  }

  // 2. ROLL NUMBER INPUT FORM (When session token is available from URL or camera scan)
  if (activeToken) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-800 rounded-2xl p-5 sm:p-6 space-y-4 shadow-sm">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 flex items-center justify-center flex-shrink-0">
              <QrCode className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-gray-900 dark:text-white text-sm sm:text-base">
                Attendance Session Active
              </h3>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Enter your Roll Number below to record your attendance
              </p>
            </div>
          </div>

          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 animate-pulse">
            QR Active
          </span>
        </div>

        <form onSubmit={handleSubmitAttendance} className="space-y-4 pt-1">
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

            <input
              type="text"
              value={rollNumber}
              onChange={(e) => setRollNumber(e.target.value)}
              placeholder="e.g. MCA-2024-01 or your roll no."
              required
              autoFocus
              className="w-full px-4 py-3 border border-gray-300 dark:border-gray-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-slate-800 dark:text-white font-mono text-base font-bold"
            />

            {/* Dynamically Fetched Student Name for registered students */}
            {fetchedStudentName && (
              <div className="mt-2 p-2.5 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-xl flex items-center justify-between text-xs text-emerald-800 dark:text-emerald-300">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-6 h-6 rounded-full bg-emerald-200 dark:bg-emerald-900 flex items-center justify-center flex-shrink-0">
                    <Check className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-300" />
                  </div>
                  <div className="truncate">
                    <span className="text-gray-500 text-[10px] uppercase block">Verified Student Name</span>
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

            {!fetchedStudentName && !isLookingUp && rollNumber.trim().length >= 2 && (
              <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-1.5 flex items-center gap-1">
                <span>ℹ️</span> If unregistered, your roll number will be saved directly for the attendance report.
              </p>
            )}
          </div>

          {errorMsg && (
            <div className="p-3 bg-red-100 dark:bg-red-900/30 border border-red-300 dark:border-red-800 rounded-lg text-xs text-red-700 dark:text-red-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || !rollNumber.trim()}
            className="w-full py-3.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold rounded-xl transition flex items-center justify-center gap-2 disabled:opacity-50 text-sm shadow-md"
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

  // 3. WAITING TO SCAN VIEW (User taps to start camera or enters session code manually)
  return (
    <div className="space-y-4">
      {cameraActive ? (
        <div className="space-y-3">
          <div
            id="attendance-qr-reader"
            className="overflow-hidden rounded-xl border border-gray-200 dark:border-gray-700 bg-black min-h-[260px]"
          />
          <button
            type="button"
            onClick={() => setCameraActive(false)}
            className="w-full py-2 text-xs font-semibold text-gray-500 hover:text-gray-700 dark:text-gray-400 text-center"
          >
            Cancel Camera Scanner
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <button
            type="button"
            onClick={() => setCameraActive(true)}
            className="w-full py-3.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-sm shadow-sm transition flex items-center justify-center gap-2"
          >
            <Camera className="w-4 h-4" />
            <span>Open In-Browser Camera Scanner</span>
          </button>

          <div className="relative flex py-1 items-center">
            <div className="flex-grow border-t border-gray-200 dark:border-gray-700" />
            <span className="flex-shrink mx-3 text-xs text-gray-400 font-medium uppercase">
              Or Enter Session Code
            </span>
            <div className="flex-grow border-t border-gray-200 dark:border-gray-700" />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (manualTokenInput.trim()) {
                setActiveToken(manualTokenInput.trim());
              }
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              placeholder="Paste or type QR session code..."
              value={manualTokenInput}
              onChange={(e) => setManualTokenInput(e.target.value)}
              className="flex-1 px-3.5 py-2.5 border border-gray-300 dark:border-gray-700 rounded-xl text-xs dark:bg-slate-800 dark:text-white"
            />
            <button
              type="submit"
              disabled={!manualTokenInput.trim()}
              className="px-4 py-2.5 bg-gray-800 dark:bg-slate-700 text-white rounded-xl text-xs font-bold hover:bg-gray-900 transition disabled:opacity-50"
            >
              Continue
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
