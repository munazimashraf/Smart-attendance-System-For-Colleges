"use client";

import { useEffect, useRef, useState } from "react";
import { QrCode, CheckCircle, AlertCircle, Loader, User, BookOpen, Calendar } from "lucide-react";
import toast from "react-hot-toast";
import { attendanceApi } from "@/lib/api";

function getDeviceId() {
  if (typeof window === "undefined") return "unknown-device";
  const key = "attendance_device_id";
  let deviceId = window.localStorage.getItem(key);
  if (!deviceId) {
    deviceId = crypto.randomUUID();
    window.localStorage.setItem(key, deviceId);
  }
  return deviceId;
}

interface AttendanceResult {
  studentName: string;
  rollNumber: string;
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

  useEffect(() => {
    if (sessionToken) {
      setActiveToken(sessionToken);
      setCameraActive(false);
    }
  }, [sessionToken]);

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
          { fps: 10, qrbox: { width: 250, height: 250 } },
          async (decodedText: string) => {
            if (!active) return;
            const token = decodedText.startsWith("http")
              ? new URL(decodedText).searchParams.get("session") || decodedText
              : decodedText;

            if (token) {
              setActiveToken(token);
              setCameraActive(false);
              await scanner.stop().catch(() => {});
            }
          },
          () => undefined
        );
      } catch (err) {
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
      toast.error("No active QR code session found");
      return;
    }
    if (!rollNumber.trim()) {
      toast.error("Please enter your roll number");
      return;
    }

    setSubmitting(true);
    setErrorMsg("");

    try {
      const res = await attendanceApi.scanSession(activeToken, getDeviceId(), rollNumber.trim());
      setResult({
        studentName: res.studentName,
        rollNumber: res.rollNumber,
        className: res.className,
        subject: res.subject,
        section: res.section,
        semester: res.semester,
        classRegisteredDate: res.classRegisteredDate,
      });
      toast.success("Attendance marked successfully!");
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
            Your attendance has been recorded successfully.
          </p>
        </div>

        {/* Fetched Details */}
        <div className="bg-white dark:bg-slate-900 rounded-xl p-4 border border-green-200 dark:border-green-800/60 text-left space-y-2 text-sm">
          <div className="flex items-center gap-2 text-gray-800 dark:text-gray-200">
            <User className="w-4 h-4 text-green-600 flex-shrink-0" />
            <span className="font-semibold">{result.studentName}</span>
            <span className="text-gray-500 dark:text-gray-400">({result.rollNumber})</span>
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
              Enter your Roll Number to record your attendance
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmitAttendance} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
              Student Roll Number / Registration Number *
            </label>
            <input
              type="text"
              value={rollNumber}
              onChange={(e) => setRollNumber(e.target.value)}
              placeholder="e.g. MCA-2024-01 or your registered roll no."
              required
              autoFocus
              className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-slate-800 dark:text-white text-base"
            />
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
            className="w-full py-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-semibold rounded-xl transition flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {submitting ? (
              <>
                <Loader className="w-5 h-5 animate-spin" />
                <span>Verifying & Marking Attendance...</span>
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
      <div id="attendance-qr-reader" className="overflow-hidden rounded-xl border border-gray-200 dark:border-gray-700" />
      <div className="p-4 rounded-lg bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 flex items-center gap-3 text-blue-800 dark:text-blue-300 text-sm">
        <QrCode className="w-5 h-5 flex-shrink-0" />
        <span>Point your camera at the teacher&apos;s attendance QR code to scan.</span>
      </div>
    </div>
  );
}
