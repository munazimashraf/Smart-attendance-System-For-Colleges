"use client";

import { useEffect, useRef, useState } from "react";
import { QrCode, CheckCircle, AlertCircle, Loader } from "lucide-react";
import toast from "react-hot-toast";
import { attendanceApi } from "@/lib/api";

function getDeviceId() {
  const key = "attendance_device_id";
  let deviceId = window.localStorage.getItem(key);
  if (!deviceId) {
    deviceId = crypto.randomUUID();
    window.localStorage.setItem(key, deviceId);
  }
  return deviceId;
}

export function QrAttendanceScanner({ sessionToken }: { sessionToken?: string }) {
  const scannerRef = useRef<any>(null);
  const scannedRef = useRef(false);
  const [message, setMessage] = useState("Point your camera at your teacher's QR code");
  const [status, setStatus] = useState<"idle" | "scanning" | "success" | "error">("idle");

  useEffect(() => {
    let active = true;
    let scanner: any;
    const start = async () => {
      try {
        const { Html5Qrcode } = await import("html5-qrcode");
        scanner = new Html5Qrcode("attendance-qr-reader");
        scannerRef.current = scanner;
        await scanner.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 250, height: 250 } },
          async (decodedText: string) => {
            if (!active || scannedRef.current) return;
            const token = decodedText.startsWith("http")
              ? new URL(decodedText).searchParams.get("session")
              : decodedText;
            if (!token) {
              setStatus("error");
              setMessage("This is not an attendance QR code");
              return;
            }
            const rollNumber = window.prompt("Enter your roll number");
            if (!rollNumber?.trim()) {
              setStatus("error");
              setMessage("A roll number is required to mark attendance");
              return;
            }

            scannedRef.current = true;
            setStatus("scanning");
            try {
              const result = await attendanceApi.scanSession(token, getDeviceId(), rollNumber.trim());
              setStatus("success");
              setMessage(`${result.message} for ${result.studentName}`);
              toast.success("Attendance marked present");
              await scanner.stop();
            } catch (error: any) {
              setStatus("error");
              setMessage(error?.response?.data?.error || "Could not mark attendance");
            }
          },
          () => undefined
        );
      } catch (error) {
        console.error("QR scanner error:", error);
        if (active) {
          setStatus("error");
          setMessage("Camera access is required to scan the QR code");
        }
      }
    };
    start();
    return () => {
      active = false;
      if (scannerRef.current) {
        scannerRef.current.stop().catch(() => undefined);
      }
    };
  }, []);

  return (
    <div className="space-y-4">
      <div id="attendance-qr-reader" className="overflow-hidden rounded-xl" />
      <div className={`p-4 rounded-lg flex items-center gap-3 ${
        status === "success" ? "bg-green-100 text-green-800" :
        status === "error" ? "bg-red-100 text-red-800" :
        status === "scanning" ? "bg-blue-100 text-blue-800" : "bg-gray-100 text-gray-700"
      }`}>
        {status === "success" ? <CheckCircle className="w-5 h-5" /> :
          status === "error" ? <AlertCircle className="w-5 h-5" /> :
            status === "scanning" ? <Loader className="w-5 h-5 animate-spin" /> :
              <QrCode className="w-5 h-5" />}
        <span className="font-medium">{sessionToken ? "Scan the active classroom QR code" : message}</span>
      </div>
      {!sessionToken && <p className="text-sm text-gray-500">{message}</p>}
    </div>
  );
}
