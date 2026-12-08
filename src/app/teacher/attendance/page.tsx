"use client";

import { useState, useEffect, useRef } from "react";
import DashboardLayout from "@/components/layout/dashboard-layout";
import { motion, AnimatePresence } from "framer-motion";
import {
  CheckCircle,
  Users,
  QrCode,
  Download,
  PlusCircle,
  Trash2,
  FileText,
  Clock,
  ArrowLeft,
  X,
  AlertTriangle,
  FileSpreadsheet,
  Search,
  UserX,
  Maximize2,
  Minimize2,
} from "lucide-react";
import { classesApi, attendanceApi } from "@/lib/api";
import toast from "react-hot-toast";
import { QRCodeSVG } from "qrcode.react";
import axios from "axios";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";

export default function TeacherAttendancePage() {
  const router = useRouter();
  const { data: session, status } = useSession();
  const userRole = (session?.user as any)?.role;

  // Security guard: If a student lands on this teacher attendance page, redirect them immediately
  useEffect(() => {
    if (status === "authenticated" && userRole === "STUDENT") {
      router.replace("/student/attendance");
    }
  }, [status, userRole, router]);

  const [availableClasses, setAvailableClasses] = useState<any[]>([]);
  const [currentClass, setCurrentClass] = useState<any>(null);
  const [attendanceList, setAttendanceList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [markingAttendance, setMarkingAttendance] = useState(false);
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [dynamicQrCode, setDynamicQrCode] = useState<string | null>(null);
  const [qrActive, setQrActive] = useState(false);
  const [countdownSeconds, setCountdownSeconds] = useState(10);
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [savingStudentId, setSavingStudentId] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [isProjectorMode, setIsProjectorMode] = useState(false);
  const isPollingRef = useRef(false);

  // Quick class modal state
  const [isQuickModalOpen, setIsQuickModalOpen] = useState(false);
  const [creatingQuickClass, setCreatingQuickClass] = useState(false);
  const [quickForm, setQuickForm] = useState({
    name: "",
    subject: "",
    semester: "1",
    section: "A",
    date: new Date().toISOString().split("T")[0],
  });

  // Finish & Delete confirmation modal
  const [confirmFinishModal, setConfirmFinishModal] = useState(false);

  // Student limit modal state
  const [showLimitModal, setShowLimitModal] = useState(false);
  const [studentLimitInput, setStudentLimitInput] = useState("");
  const [maxStudentsLimit, setMaxStudentsLimit] = useState<number | null>(null);
  const [limitReached, setLimitReached] = useState(false);

  useEffect(() => {
    fetchCurrentClass();
  }, []);

  const fetchCurrentClass = async () => {
    try {
      setLoading(true);
      const urlParams = new URLSearchParams(window.location.search);
      const classId = urlParams.get("classId");

      const allClasses = await classesApi.getAll();
      const userRole = (session?.user as any)?.role;
      const userId = (session?.user as any)?.id;

      let filteredClasses = allClasses;
      if (userRole === "TEACHER" && userId) {
        filteredClasses = allClasses.filter((c: any) => c.teacherId === userId || !c.teacherId);
      }

      setAvailableClasses(filteredClasses);

      if (classId) {
        const selectedClass = filteredClasses.find((c: any) => c.id === classId);
        if (selectedClass) {
          handleClassSelection(selectedClass);
        }
      }
    } catch (error) {
      console.error("Failed to fetch class:", error);
      toast.error("Failed to load class information");
    } finally {
      setLoading(false);
    }
  };

  const handleClassSelection = async (selectedClass: any) => {
    setCurrentClass(selectedClass);
    setSessionToken(null);
    setQrActive(false);
    setIsProjectorMode(false);
    try {
      setLoading(true);
      const students = await classesApi.getStudents(selectedClass.id);
      setAttendanceList(students || []);
      // Fetch initial attendance records
      refreshAttendanceStatusForClass(selectedClass.id, students || []);
    } catch (error) {
      toast.error("Failed to load students for this class");
    } finally {
      setLoading(false);
    }
  };

  const refreshAttendanceStatusForClass = async (classId: string, currentStudents: any[]) => {
    try {
      const response = await axios.get(`/api/attendance/mark?classId=${classId}&date=${selectedDate}`);
      const records: any[] = response.data || [];

      setAttendanceList(() => {
        const studentMap = new Map<string, any>();

        // Enrolled registered students
        for (const s of currentStudents) {
          studentMap.set(s.id, { ...s, marked: false, status: "ABSENT" });
        }

        // Attendance records (including non-registered students / guests who scanned)
        for (const rec of records) {
          if (!rec.student) continue;
          const s = rec.student;
          const isGuest =
            s.role === "GUEST" ||
            s.firstName === "Guest" ||
            s.email?.startsWith("guest_") ||
            rec.remarks?.toLowerCase().includes("guest");

          const isUnregistered =
            isGuest ||
            !s.firstName ||
            s.firstName === "-" ||
            s.firstName === "Student" ||
            rec.remarks?.toLowerCase().includes("unregistered");

          const studentDisplayName = isGuest
            ? `Guest (${s.registrationNumber || "Student"})`
            : isUnregistered
            ? "-"
            : `${s.firstName} ${s.lastName}`.trim();

          studentMap.set(s.id, {
            id: s.id,
            name: studentDisplayName,
            email: isUnregistered ? "-" : s.email,
            rollNumber: s.registrationNumber || "-",
            isUnregistered,
            isGuest,
            marked: rec.status === "PRESENT",
            status: rec.status,
            checkInTime: rec.checkInTime,
            method: rec.method || "QR",
          });
        }

        return Array.from(studentMap.values());
      });
    } catch (error) {
      console.error("Failed to refresh attendance status:", error);
    }
  };

  const refreshAttendanceStatus = async () => {
    if (!currentClass || isPollingRef.current) return;
    try {
      isPollingRef.current = true;
      await refreshAttendanceStatusForClass(currentClass.id, attendanceList);
    } finally {
      isPollingRef.current = false;
    }
  };

  const toggleStudentStatus = async (studentId: string, currentStatus?: string) => {
    if (!currentClass) return;
    const newStatus = currentStatus === "PRESENT" ? "ABSENT" : "PRESENT";
    try {
      setSavingStudentId(studentId);
      await axios.post("/api/attendance/mark", {
        studentId,
        classId: currentClass.id,
        status: newStatus,
        date: selectedDate,
      });
      setAttendanceList((students) =>
        students.map((student) =>
          student.id === studentId
            ? { ...student, marked: newStatus === "PRESENT", status: newStatus }
            : student
        )
      );
      toast.success(
        newStatus === "PRESENT" ? "Student marked present" : "Student marked absent"
      );
    } catch (error: any) {
      toast.error(error?.response?.data?.error || "Could not update attendance");
    } finally {
      setSavingStudentId(null);
    }
  };

  const finalizeAbsentees = async () => {
    if (!currentClass) return;
    try {
      const res = await axios.post("/api/attendance/mark", {
        action: "finalize",
        classId: currentClass.id,
        date: selectedDate,
      });
      toast.success(res.data?.message || "Absent students recorded successfully");
      refreshAttendanceStatus();
    } catch (error: any) {
      toast.error(error?.response?.data?.error || "Failed to finalize absentees");
    }
  };

  // Quick temporary class creation
  const handleCreateQuickClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickForm.name.trim() || !quickForm.subject.trim()) {
      toast.error("Please enter Course/Class name and Subject");
      return;
    }

    try {
      setCreatingQuickClass(true);
      const res = await axios.post("/api/classes/quick", {
        name: quickForm.name,
        subject: quickForm.subject,
        semester: quickForm.semester,
        section: quickForm.section,
      });

      const { class: createdClass, session: createdSession } = res.data;
      setIsQuickModalOpen(false);
      setAvailableClasses((prev) => [createdClass, ...prev]);
      setCurrentClass(createdClass);
      setSelectedDate(quickForm.date);
      setAttendanceList([]);

      if (createdSession?.token) {
        setSessionToken(createdSession.token);
        setQrActive(true);
      }

      toast.success("Quick Class created & QR Attendance activated!");
    } catch (err: any) {
      toast.error(err?.response?.data?.error || "Failed to create quick class");
    } finally {
      setCreatingQuickClass(false);
    }
  };

  // Export report and optionally delete temporary class
  const exportAttendance = async (format: "pdf" | "excel", finishAndDelete = false) => {
    if (!currentClass) return;
    try {
      setExporting(true);
      const date = selectedDate;
      const response = await axios.post(
        "/api/export/attendance",
        {
          startDate: date,
          endDate: date,
          classId: currentClass.id,
          format,
          presentOnly: true,
        },
        { responseType: "blob" }
      );

      const ext = format === "pdf" ? "pdf" : "xlsx";
      const blob = new Blob([response.data], {
        type: format === "pdf" ? "application/pdf" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      const safeSubject = (currentClass.subject || "attendance").replace(/[^a-zA-Z0-9_-]/g, "_");
      link.download = `attendance_${safeSubject}_${date}.${ext}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);

      toast.success(`Attendance report downloaded (${ext.toUpperCase()})`);

      if (finishAndDelete) {
        // Deactivate session first if active
        if (qrActive) {
          await attendanceApi.stopSession(currentClass.id).catch(() => {});
        }
        // Permanently delete the temporary class
        await axios.delete(`/api/classes/${currentClass.id}`);
        toast.success("Temporary class attendance saved and class deleted cleanly!");
        setCurrentClass(null);
        setSessionToken(null);
        setQrActive(false);
        setAttendanceList([]);
        fetchCurrentClass();
      }
    } catch (error: any) {
      console.error("Export error:", error);
      toast.error(error?.response?.data?.error || "Could not export attendance");
    } finally {
      setExporting(false);
      setConfirmFinishModal(false);
    }
  };

  const handleDeleteClass = async () => {
    if (!currentClass) return;
    if (
      !window.confirm(
        `Are you sure you want to delete "${currentClass.subject}"? All associated attendance records for this class will be permanently removed.`
      )
    ) {
      return;
    }

    try {
      setLoading(true);
      await axios.delete(`/api/classes/${currentClass.id}`);
      toast.success("Class deleted successfully");
      setCurrentClass(null);
      setSessionToken(null);
      setQrActive(false);
      setAttendanceList([]);
      fetchCurrentClass();
    } catch (err: any) {
      toast.error(err?.response?.data?.error || "Failed to delete class");
    } finally {
      setLoading(false);
    }
  };

  const startAttendanceWithLimit = async (limitVal?: number) => {
    if (!currentClass) return;
    try {
      setMarkingAttendance(true);
      setShowLimitModal(false);
      setLimitReached(false);
      const session = await attendanceApi.startSession(currentClass.id, limitVal);
      setSessionToken(session.token);
      setDynamicQrCode(session.dynamicCode || session.token);
      setMaxStudentsLimit(limitVal || null);
      setQrActive(true);
      setCountdownSeconds(5);
      if (limitVal && limitVal > 0) {
        toast.success(`Dynamic QR activated with limit: ${limitVal} students`);
      } else {
        toast.success("Anti-Proxy Dynamic QR Activated (Changes every 5s)");
      }
    } catch (error: any) {
      toast.error(error?.response?.data?.error || "Could not activate attendance");
    } finally {
      setMarkingAttendance(false);
    }
  };

  const activateAttendance = () => {
    if (!currentClass) return;
    setStudentLimitInput("");
    setShowLimitModal(true);
  };

  // Dynamic QR auto-rotation effect: fetch a new signed QR code every 5 seconds
  useEffect(() => {
    if (!qrActive || !currentClass) return;

    let active = true;

    const fetchDynamicQrCode = async () => {
      try {
        const res = await axios.get(`/api/attendance/session/token?classId=${currentClass.id}`);
        if (!active) return;

        if (res.data?.limitReached) {
          setLimitReached(true);
          setQrActive(false);
          setIsProjectorMode(false);
          setSessionToken(null);
          setDynamicQrCode(null);
          toast.error(res.data?.message || "Student limit reached! QR code deactivated.", { duration: 6000 });
          return;
        }

        if (res.data?.code) {
          setDynamicQrCode(res.data.code);
          setCountdownSeconds(10);
          if (res.data.maxStudents) {
            setMaxStudentsLimit(res.data.maxStudents);
          }
        }
      } catch {
        // Fallback silently if network hiccup
      }
    };

    // Immediate initial fetch
    fetchDynamicQrCode();

    // Rotate every 10000ms (10 seconds)
    const rotateInterval = window.setInterval(fetchDynamicQrCode, 10000);

    // Visual 1-second countdown ticker for the teacher UI
    const tickerInterval = window.setInterval(() => {
      setCountdownSeconds((prev) => (prev <= 1 ? 10 : prev - 1));
    }, 1000);

    return () => {
      active = false;
      window.clearInterval(rotateInterval);
      window.clearInterval(tickerInterval);
    };
  }, [qrActive, currentClass]);

  useEffect(() => {
    if (!qrActive || !currentClass) return;

    // Refresh attendance status periodically (every 3 seconds)
    const intervalId = window.setInterval(refreshAttendanceStatus, 3000);
    refreshAttendanceStatus();
    return () => {
      window.clearInterval(intervalId);
    };
  }, [currentClass, qrActive, selectedDate]);

  useEffect(() => {
    if (!isProjectorMode) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsProjectorMode(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isProjectorMode]);

  const deactivateAttendance = async () => {
    if (!currentClass) return;
    try {
      await attendanceApi.stopSession(currentClass.id);
      setSessionToken(null);
      setDynamicQrCode(null);
      setQrActive(false);
      setIsProjectorMode(false);

      // Auto-finalize remaining enrolled students as ABSENT so deductions immediately apply
      try {
        await axios.post("/api/attendance/mark", {
          action: "finalize",
          classId: currentClass.id,
          date: selectedDate,
        });
      } catch {}

      toast.success("Attendance ended. Absent students recorded.");
      refreshAttendanceStatus();
    } catch (error: any) {
      toast.error(error?.response?.data?.error || "Could not deactivate attendance");
    }
  };

  const presentCount = attendanceList.filter((s) => s.marked).length;

  // Block students completely from viewing teacher attendance or creating classes
  if (userRole === "STUDENT") {
    return (
      <DashboardLayout>
        <div className="flex flex-col items-center justify-center min-h-[50vh] text-center p-6">
          <div className="w-10 h-10 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mb-4" />
          <p className="text-sm text-gray-600 dark:text-gray-300 font-medium">Redirecting to Student Attendance...</p>
        </div>
      </DashboardLayout>
    );
  }

  const canCreateQuickClass = userRole === "TEACHER" || userRole === "ADMIN" || userRole === "HOD";

  return (
    <DashboardLayout>
      <div className="space-y-6 max-w-7xl mx-auto">
        {/* Header Actions */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-gray-200 dark:border-gray-800">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
              Classroom Attendance
            </h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Take QR attendance on the spot, record non-registered student roll numbers, and export PDF reports.
            </p>
          </div>

          <div className="flex items-center gap-3">
            {canCreateQuickClass && (
              <button
                onClick={() => setIsQuickModalOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl shadow-sm text-sm font-semibold transition"
              >
                <PlusCircle className="w-4 h-4" />
                Create Quick Class
              </button>
            )}
            {currentClass && (
              <button
                onClick={() => {
                  setCurrentClass(null);
                  setSessionToken(null);
                  setQrActive(false);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 border border-gray-300 dark:border-gray-700 rounded-xl text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-slate-800 transition"
              >
                <ArrowLeft className="w-4 h-4" />
                Change Class
              </button>
            )}
          </div>
        </div>

        {/* Current Class Banner */}
        {currentClass && (
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-gradient-to-r from-blue-700 via-indigo-700 to-purple-800 rounded-2xl p-6 text-white shadow-md relative overflow-hidden"
          >
            <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div>
                <span className="inline-block px-3 py-1 bg-white/20 backdrop-blur-sm rounded-full text-xs font-semibold uppercase tracking-wider mb-2">
                  Semester {currentClass.semester} • Section {currentClass.section}
                </span>
                <h2 className="text-2xl md:text-3xl font-extrabold">{currentClass.subject}</h2>
                <p className="text-blue-100 text-sm mt-1">
                  Course: <span className="font-semibold text-white">{currentClass.name}</span> • Department: {currentClass.department || "Computer Science"}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <div className="flex items-center gap-6 bg-white/10 backdrop-blur-md px-5 py-3 rounded-2xl border border-white/20">
                  <div className="text-center">
                    <p className="text-3xl font-black text-green-300">{presentCount}</p>
                    <p className="text-xs text-blue-100 font-medium uppercase tracking-wide">Present</p>
                  </div>
                  <div className="w-px h-10 bg-white/20" />
                  <div className="text-center">
                    <p className="text-3xl font-black">{attendanceList.length}</p>
                    <p className="text-xs text-blue-100 font-medium uppercase tracking-wide">Recorded</p>
                  </div>
                </div>

                <button
                  onClick={() => exportAttendance("pdf", false)}
                  disabled={exporting}
                  className="inline-flex items-center gap-2 px-5 py-3 bg-white text-blue-800 hover:bg-blue-50 font-bold rounded-2xl shadow-sm text-sm transition shrink-0"
                  title="Export Official PDF Report for this Class"
                >
                  <FileText className="w-4 h-4 text-red-600" />
                  {exporting ? "Exporting PDF..." : "Export Class PDF"}
                </button>
              </div>
            </div>
          </motion.div>
        )}

        {/* Class Selection UI (when no class is currently active) */}
        {!currentClass && !loading && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white dark:bg-slate-900 rounded-2xl p-8 shadow-sm border border-gray-200 dark:border-gray-800"
          >
            <div className="text-center mb-8 max-w-lg mx-auto">
              <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Select or Create a Class</h2>
              <p className="text-gray-500 dark:text-gray-400 mt-2 text-sm">
                Choose an assigned class from below or click <strong>&quot;Create Quick Class&quot;</strong> to start attendance immediately without waiting for admin setup.
              </p>
              <div className="mt-4">
                <button
                  onClick={() => setIsQuickModalOpen(true)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-semibold shadow-sm text-sm"
                >
                  <PlusCircle className="w-4 h-4" />
                  + Create Quick Class Now
                </button>
              </div>
            </div>

            {availableClasses.length === 0 ? (
              <div className="text-center p-10 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-dashed border-gray-300 dark:border-gray-700">
                <Users className="w-12 h-12 text-gray-400 mx-auto mb-3" />
                <p className="text-gray-700 dark:text-gray-300 font-medium">No assigned classes found.</p>
                <p className="text-xs text-gray-500 mt-1">
                  Use the &quot;Create Quick Class&quot; button above to start taking attendance right away.
                </p>
              </div>
            ) : (
              <div>
                <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-4">
                  Existing &amp; Assigned Classes
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {availableClasses.map((cls) => (
                    <button
                      key={cls.id}
                      onClick={() => handleClassSelection(cls)}
                      className="p-5 border border-gray-200 dark:border-gray-800 rounded-2xl hover:border-blue-500 hover:shadow-md transition text-left group bg-white dark:bg-slate-900"
                    >
                      <div className="flex items-start justify-between">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300">
                          Semester {cls.semester}
                        </span>
                        <span className="text-xs text-gray-400">Sec {cls.section}</span>
                      </div>
                      <h4 className="font-bold text-gray-900 dark:text-white text-lg mt-3 group-hover:text-blue-600 transition">
                        {cls.subject}
                      </h4>
                      <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{cls.name}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </motion.div>
        )}

        {loading && <div className="text-center py-12 text-gray-500">Loading class data...</div>}

        {!loading && currentClass && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Left 2 Cols: QR Code & Controls */}
            <div className="lg:col-span-1 space-y-6">
              {/* QR Code Section */}
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800 p-6 flex flex-col items-center text-center"
              >
                <div className="w-full flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <QrCode className="w-5 h-5 text-blue-600" />
                    <h3 className="font-bold text-gray-900 dark:text-white text-base">QR Scanner</h3>
                  </div>
                  {qrActive && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 animate-pulse">
                      <span className="w-2 h-2 rounded-full bg-emerald-500" />
                      Live Active
                    </span>
                  )}
                </div>

                {sessionToken ? (
                  <div className="flex flex-col items-center gap-4 w-full">
                    {/* Student Limit Badge */}
                    {maxStudentsLimit && maxStudentsLimit > 0 && (
                      <div className="w-full bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800 rounded-xl px-3 py-2 flex items-center justify-between text-xs">
                        <span className="font-semibold text-purple-800 dark:text-purple-300 flex items-center gap-1.5">
                          <Users className="w-3.5 h-3.5" />
                          Attendance Limit
                        </span>
                        <span className="font-bold text-purple-700 dark:text-purple-300 bg-purple-100 dark:bg-purple-900/60 px-2 py-0.5 rounded-full">
                          {presentCount} / {maxStudentsLimit} Students
                        </span>
                      </div>
                    )}

                    <div className="bg-white p-4 rounded-2xl shadow-inner border border-gray-200 relative group">
                      <QRCodeSVG
                        value={`${typeof window !== "undefined" ? window.location.origin : ""}/student/attendance?session=${encodeURIComponent(dynamicQrCode || sessionToken || "")}`}
                        size={210}
                        level="M"
                      />
                    </div>

                    {/* 2-Second Dynamic Rolling Security Indicator */}
                    <div className="w-full bg-blue-50/80 dark:bg-blue-950/40 border border-blue-200/80 dark:border-blue-900/50 rounded-xl p-2.5 flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span className="relative flex h-2.5 w-2.5">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                          <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
                        </span>
                        <span className="font-bold text-gray-800 dark:text-gray-200 text-[11px]">
                          Anti-Proxy Dynamic QR
                        </span>
                      </div>
                      <span className="font-mono font-bold text-blue-700 dark:text-blue-300 bg-white dark:bg-slate-800 px-2 py-0.5 rounded shadow-xs text-[11px]">
                        Rotates in {countdownSeconds}s
                      </span>
                    </div>

                    <div className="bg-slate-50 dark:bg-slate-800/60 rounded-xl p-3 text-xs text-gray-500 dark:text-gray-400 space-y-1 w-full text-left">
                      <p className="font-medium text-gray-700 dark:text-gray-300">
                        📱 Students must scan this live on-screen QR with their camera.
                      </p>
                      <p className="text-[11px] text-amber-600 dark:text-amber-400 font-medium">
                        🛡️ Changes every 10s — forwarded photos or screenshots cannot be used.
                      </p>
                    </div>

                    <div className="flex flex-col gap-2 w-full mt-2">
                      <button
                        type="button"
                        onClick={() => setIsProjectorMode(true)}
                        className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-gray-100 text-white dark:text-slate-900 rounded-xl text-xs font-bold transition inline-flex items-center justify-center gap-2 shadow-sm"
                      >
                        <Maximize2 className="w-4 h-4" />
                        Open Projector Mode
                      </button>
                      <div className="flex gap-2 w-full">
                        <button
                          onClick={activateAttendance}
                          disabled={markingAttendance}
                          className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold transition"
                        >
                          Change Limit / Reset
                        </button>
                        <button
                          onClick={deactivateAttendance}
                          className="flex-1 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-semibold transition"
                        >
                          Deactivate QR
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="py-10 px-4 text-center w-full">
                    {limitReached ? (
                      <div className="mb-4 p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-xl text-left">
                        <div className="flex items-center gap-2 text-red-700 dark:text-red-400 font-bold text-sm">
                          <AlertTriangle className="w-4 h-4 shrink-0" />
                          Student Limit Reached!
                        </div>
                        <p className="text-xs text-red-600 dark:text-red-300 mt-1">
                          The target limit ({maxStudentsLimit} students) has been reached. QR attendance is closed to avoid proxy scans.
                        </p>
                      </div>
                    ) : null}
                    <div className="w-16 h-16 rounded-full bg-blue-50 dark:bg-blue-950/40 text-blue-600 mx-auto flex items-center justify-center mb-4">
                      <QrCode className="w-8 h-8" />
                    </div>
                    <p className="text-sm font-semibold text-gray-800 dark:text-gray-200">
                      {limitReached ? "Attendance Session Ended" : "QR is Currently Inactive"}
                    </p>
                    <p className="text-xs text-gray-500 mt-1 mb-4">
                      {presentCount > 0
                        ? `Attendance recorded for ${presentCount} student(s). You can export your class PDF report below.`
                        : "Click below to generate an active dynamic QR code for this class."}
                    </p>

                    <div className="space-y-2">
                      {presentCount > 0 && (
                        <button
                          onClick={() => exportAttendance("pdf", false)}
                          disabled={exporting}
                          className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-sm transition inline-flex items-center justify-center gap-2"
                        >
                          <Download className="w-4 h-4" />
                          {exporting ? "Generating PDF..." : "Export Class Attendance PDF"}
                        </button>
                      )}
                      <button
                        onClick={activateAttendance}
                        disabled={markingAttendance}
                        className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shadow-sm transition"
                      >
                        {markingAttendance ? "Generating..." : "Activate / Resume QR Code"}
                      </button>
                    </div>
                  </div>
                )}
              </motion.div>

              {/* Class Management & Export Box */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800 p-6 space-y-4">
                <h3 className="font-bold text-gray-900 dark:text-white text-sm">Attendance Date</h3>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-gray-300 dark:border-gray-700 rounded-xl dark:bg-slate-800 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />

                <div className="pt-2 border-t border-gray-100 dark:border-gray-800 space-y-2.5">
                  <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider">Reports &amp; Actions</h4>

                  {/* Primary Download Button for Added Classes */}
                  <button
                    onClick={() => exportAttendance("pdf", false)}
                    disabled={exporting}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl text-sm font-bold shadow-sm transition"
                  >
                    <Download className="w-4 h-4" />
                    {exporting ? "Generating PDF..." : "Export Class Attendance (PDF)"}
                  </button>
                  <p className="text-[11px] text-gray-500 text-center">
                    Downloads official attendance report for this class. Class remains saved.
                  </p>

                  {/* Standard Exports */}
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      onClick={() => exportAttendance("pdf", false)}
                      disabled={exporting}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-gray-800 dark:text-gray-200 rounded-xl text-xs font-semibold transition"
                    >
                      <FileText className="w-4 h-4 text-red-500" />
                      PDF Report
                    </button>
                    <button
                      onClick={() => exportAttendance("excel", false)}
                      disabled={exporting}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-gray-800 dark:text-gray-200 rounded-xl text-xs font-semibold transition"
                    >
                      <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                      Excel Report
                    </button>
                  </div>

                  {/* Finish & Clean Up Temporary Class Button */}
                  <div className="pt-2 border-t border-gray-100 dark:border-gray-800 space-y-1.5">
                    <button
                      onClick={() => setConfirmFinishModal(true)}
                      className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/30 rounded-xl text-xs font-medium transition"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Clean Up Temporary Quick Class
                    </button>
                  </div>

                  <div className="pt-3">
                    <button
                      onClick={handleDeleteClass}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-xl text-xs font-medium transition"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete Class Without Report
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Right 2 Cols: Live Attendance Table & Mobile Cards */}
            <div className="lg:col-span-2">
              <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800 p-4 sm:p-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                  <div>
                    <h3 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white flex items-center gap-2">
                      <Users className="w-5 h-5 text-blue-600" />
                      Live Attendance Records
                    </h3>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                      Auto-updates every 3 seconds as students scan their QR code.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                    <span className="text-xs px-3 py-1.5 bg-green-50 text-green-700 dark:bg-green-950/40 dark:text-green-300 rounded-lg font-bold border border-green-200 dark:border-green-800/40">
                      {presentCount} Present
                    </span>
                    <span className="text-xs text-gray-400">of {attendanceList.length}</span>
                    <button
                      onClick={() => exportAttendance("pdf", false)}
                      disabled={exporting}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 hover:bg-blue-100 rounded-lg text-xs font-bold border border-blue-200 dark:border-blue-800 transition"
                      title="Download PDF attendance report for this class"
                    >
                      <Download className="w-3.5 h-3.5 text-blue-600" />
                      Download PDF
                    </button>
                    <button
                      onClick={finalizeAbsentees}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 hover:bg-amber-100 rounded-lg text-xs font-bold border border-amber-200 dark:border-amber-800 transition"
                      title="Record absent status for all non-attending students for today"
                    >
                      <UserX className="w-3.5 h-3.5 text-amber-600" />
                      Mark Absentees
                    </button>
                  </div>
                </div>

                {/* Search Box (Crucial for 70-100+ students on mobile) */}
                {attendanceList.length > 0 && (
                  <div className="relative mb-4">
                    <input
                      type="text"
                      placeholder="Search Roll No. or Student Name..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full pl-9 pr-4 py-2.5 text-xs sm:text-sm border border-gray-200 dark:border-gray-700 rounded-xl dark:bg-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <Search className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
                  </div>
                )}

                {attendanceList.length === 0 ? (
                  <div className="text-center py-14 px-4 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-dashed border-gray-200 dark:border-gray-800">
                    <Clock className="w-10 h-10 text-gray-400 mx-auto mb-2" />
                    <p className="text-sm font-semibold text-gray-700 dark:text-gray-300">
                      Waiting for students to scan...
                    </p>
                    <p className="text-xs text-gray-400 mt-1 max-w-sm mx-auto">
                      When students scan the QR code and enter their Roll Number, they will immediately appear here.
                    </p>
                  </div>
                ) : (
                  <>
                    {/* MOBILE CARD VIEW (Optimized for Phones) */}
                    <div className="sm:hidden space-y-2.5 max-h-[480px] overflow-y-auto pr-1">
                      {attendanceList
                        .filter((s) => {
                          if (!searchQuery.trim()) return true;
                          const q = searchQuery.toLowerCase().trim();
                          return (
                            (s.name && s.name.toLowerCase().includes(q)) ||
                            (s.rollNumber && s.rollNumber.toLowerCase().includes(q)) ||
                            (s.email && s.email.toLowerCase().includes(q))
                          );
                        })
                        .map((student) => (
                          <div
                            key={student.id}
                            className="p-3 bg-slate-50/80 dark:bg-slate-800/60 rounded-xl border border-gray-200/80 dark:border-gray-800 flex items-center justify-between gap-2 shadow-xs"
                          >
                            <div className="space-y-1 min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-xs font-bold px-2 py-0.5 bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300 rounded">
                                  {student.rollNumber || "-"}
                                </span>
                                <span className="text-[11px] text-gray-400">
                                  {student.checkInTime
                                    ? new Date(student.checkInTime).toLocaleTimeString("en-IN", {
                                        hour: "2-digit",
                                        minute: "2-digit",
                                      })
                                    : ""}
                                </span>
                              </div>
                              <p className="font-semibold text-xs text-gray-900 dark:text-white truncate flex items-center gap-1.5">
                                {student.name}
                                {student.isGuest && (
                                  <span className="text-[10px] px-1.5 py-0.5 bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 rounded font-semibold">
                                    Guest
                                  </span>
                                )}
                              </p>
                            </div>

                            <div className="flex items-center gap-1.5 flex-shrink-0">
                              {student.marked ? (
                                <>
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-green-100 text-green-800 dark:bg-green-950/60 dark:text-green-300 rounded-full text-[11px] font-bold">
                                    <CheckCircle className="w-3.5 h-3.5" />
                                    Present
                                  </span>
                                  <button
                                    onClick={() => toggleStudentStatus(student.id, "PRESENT")}
                                    disabled={savingStudentId === student.id}
                                    className="px-2 py-0.5 text-[10px] font-semibold text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded border border-red-200 dark:border-red-900"
                                    title="Mark student as Absent"
                                  >
                                    {savingStudentId === student.id ? "..." : "Absent"}
                                  </button>
                                </>
                              ) : (
                                <button
                                  onClick={() => toggleStudentStatus(student.id, "ABSENT")}
                                  disabled={savingStudentId === student.id}
                                  className="px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-xs"
                                >
                                  {savingStudentId === student.id ? "..." : "Mark Present"}
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                    </div>

                    {/* TABLE VIEW (For Tablets & Desktops) */}
                    <div className="hidden sm:block overflow-x-auto max-h-[500px]">
                      <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-gray-500 uppercase tracking-wider sticky top-0 z-10">
                          <tr>
                            <th className="py-3 px-4 rounded-l-lg">Roll No.</th>
                            <th className="py-3 px-4">Student Name</th>
                            <th className="py-3 px-4">Status</th>
                            <th className="py-3 px-4">Time</th>
                            <th className="py-3 px-4 rounded-r-lg text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                          {attendanceList
                            .filter((s) => {
                              if (!searchQuery.trim()) return true;
                              const q = searchQuery.toLowerCase().trim();
                              return (
                                (s.name && s.name.toLowerCase().includes(q)) ||
                                (s.rollNumber && s.rollNumber.toLowerCase().includes(q)) ||
                                (s.email && s.email.toLowerCase().includes(q))
                              );
                            })
                            .map((student) => (
                              <tr
                                key={student.id}
                                className="hover:bg-slate-50/60 dark:hover:bg-slate-800/50 transition"
                              >
                                <td className="py-3 px-4 font-mono font-bold text-gray-900 dark:text-white">
                                  <span className="inline-block px-2.5 py-1 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 rounded-md text-xs font-semibold">
                                    {student.rollNumber || "-"}
                                  </span>
                                </td>
                                <td className="py-3 px-4 font-medium text-gray-800 dark:text-gray-200">
                                  <span className="inline-flex items-center gap-1.5">
                                    {student.name}
                                    {student.isGuest && (
                                      <span className="text-[10px] px-1.5 py-0.5 bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 rounded font-semibold">
                                        Guest
                                      </span>
                                    )}
                                  </span>
                                </td>
                                <td className="py-3 px-4">
                                  {student.marked ? (
                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-green-100 text-green-800 dark:bg-green-950/60 dark:text-green-300 rounded-full text-xs font-semibold">
                                      <CheckCircle className="w-3.5 h-3.5" />
                                      Present
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center px-2 py-0.5 bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400 rounded-full text-xs">
                                      Absent
                                    </span>
                                  )}
                                </td>
                                <td className="py-3 px-4 text-xs text-gray-500">
                                  {student.checkInTime
                                    ? new Date(student.checkInTime).toLocaleTimeString("en-IN", {
                                        hour: "2-digit",
                                        minute: "2-digit",
                                      })
                                    : "-"}
                                </td>
                                <td className="py-3 px-4 text-right">
                                  {student.marked ? (
                                    <button
                                      onClick={() => toggleStudentStatus(student.id, "PRESENT")}
                                      disabled={savingStudentId === student.id}
                                      className="px-2.5 py-1 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg text-xs font-semibold transition border border-red-200 dark:border-red-900"
                                      title="Mark student as Absent"
                                    >
                                      {savingStudentId === student.id ? "..." : "Mark Absent"}
                                    </button>
                                  ) : (
                                    <button
                                      onClick={() => toggleStudentStatus(student.id, "ABSENT")}
                                      disabled={savingStudentId === student.id}
                                      className="px-2.5 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold transition shadow-xs"
                                      title="Mark student as Present"
                                    >
                                      {savingStudentId === student.id ? "..." : "Mark Present"}
                                    </button>
                                  )}
                                </td>
                              </tr>
                            ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {/* MODAL: SET ATTENDANCE STUDENT LIMIT */}
        <AnimatePresence>
          {showLimitModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="bg-white dark:bg-slate-900 rounded-2xl shadow-xl max-w-md w-full p-6 border border-gray-200 dark:border-gray-800 relative"
              >
                <button
                  onClick={() => setShowLimitModal(false)}
                  className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                >
                  <X className="w-5 h-5" />
                </button>

                <div className="w-12 h-12 rounded-xl bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 flex items-center justify-center mb-4">
                  <Users className="w-6 h-6" />
                </div>

                <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-1">
                  Set Student Attendance Limit
                </h3>
                <p className="text-sm text-gray-600 dark:text-gray-400 mb-5">
                  How many students are you expecting? Once this number of students scan, the QR code will automatically deactivate to avoid proxies.
                </p>

                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1.5">
                      Number of Students
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={500}
                      placeholder="e.g. 20 (or leave blank for unlimited)"
                      value={studentLimitInput}
                      onChange={(e) => setStudentLimitInput(e.target.value)}
                      className="w-full px-4 py-3 border border-gray-300 dark:border-gray-700 rounded-xl text-base font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-slate-800 dark:text-white"
                      autoFocus
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          const parsed = studentLimitInput.trim() ? parseInt(studentLimitInput.trim(), 10) : undefined;
                          startAttendanceWithLimit(parsed && parsed > 0 ? parsed : undefined);
                        }
                      }}
                    />
                  </div>

                  {/* Quick preset chips */}
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs text-gray-500 dark:text-gray-400">Quick set:</span>
                    {[15, 20, 25, 30, 40, 50].map((num) => (
                      <button
                        key={num}
                        type="button"
                        onClick={() => setStudentLimitInput(String(num))}
                        className={`text-xs px-2.5 py-1 rounded-lg border font-medium transition ${
                          studentLimitInput === String(num)
                            ? "bg-blue-600 text-white border-blue-600"
                            : "border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-slate-800"
                        }`}
                      >
                        {num}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setStudentLimitInput("")}
                      className={`text-xs px-2.5 py-1 rounded-lg border font-medium transition ${
                        studentLimitInput === ""
                          ? "bg-gray-800 text-white dark:bg-white dark:text-gray-900 border-transparent"
                          : "border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-slate-800"
                      }`}
                    >
                      Unlimited
                    </button>
                  </div>

                  <div className="flex gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setShowLimitModal(false)}
                      className="flex-1 py-2.5 border border-gray-300 dark:border-gray-700 rounded-xl text-sm font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-slate-800 transition"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={markingAttendance}
                      onClick={() => {
                        const parsed = studentLimitInput.trim() ? parseInt(studentLimitInput.trim(), 10) : undefined;
                        startAttendanceWithLimit(parsed && parsed > 0 ? parsed : undefined);
                      }}
                      className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-bold shadow-md hover:shadow-lg transition flex items-center justify-center gap-2"
                    >
                      <QrCode className="w-4 h-4" />
                      {studentLimitInput.trim() && parseInt(studentLimitInput.trim(), 10) > 0
                        ? `Start (Limit: ${studentLimitInput.trim()})`
                        : "Start (Unlimited)"}
                    </button>
                  </div>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* MODAL: CREATE QUICK CLASS */}
        <AnimatePresence>
          {isQuickModalOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="bg-white dark:bg-slate-900 rounded-2xl shadow-xl max-w-md w-full p-6 border border-gray-200 dark:border-gray-800 relative"
              >
                <button
                  onClick={() => setIsQuickModalOpen(false)}
                  className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                >
                  <X className="w-5 h-5" />
                </button>

                <h3 className="text-xl font-bold text-gray-900 dark:text-white flex items-center gap-2 mb-1">
                  <PlusCircle className="w-5 h-5 text-blue-600" />
                  Create Quick / Temporary Class
                </h3>
                <p className="text-xs text-gray-500 dark:text-gray-400 mb-5">
                  Set up a temporary class session on the spot. Non-registered students will be able to enter their Roll Numbers upon scanning.
                </p>

                <form onSubmit={handleCreateQuickClass} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1">
                      Course / Class Name *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. MCA / MIT"
                      value={quickForm.name}
                      onChange={(e) => setQuickForm({ ...quickForm, name: e.target.value })}
                      className="w-full px-3.5 py-2.5 border border-gray-300 dark:border-gray-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-slate-800 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1">
                      Subject Name *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Design & Analysis of Algorithms"
                      value={quickForm.subject}
                      onChange={(e) => setQuickForm({ ...quickForm, subject: e.target.value })}
                      className="w-full px-3.5 py-2.5 border border-gray-300 dark:border-gray-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-slate-800 dark:text-white"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1">
                        Semester
                      </label>
                      <select
                        value={quickForm.semester}
                        onChange={(e) => setQuickForm({ ...quickForm, semester: e.target.value })}
                        className="w-full px-3.5 py-2.5 border border-gray-300 dark:border-gray-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-slate-800 dark:text-white"
                      >
                        {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => (
                          <option key={sem} value={sem}>
                            Semester {sem}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1">
                        Section
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. A"
                        value={quickForm.section}
                        onChange={(e) => setQuickForm({ ...quickForm, section: e.target.value })}
                        className="w-full px-3.5 py-2.5 border border-gray-300 dark:border-gray-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-slate-800 dark:text-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1">
                      Attendance Date
                    </label>
                    <input
                      type="date"
                      value={quickForm.date}
                      onChange={(e) => setQuickForm({ ...quickForm, date: e.target.value })}
                      className="w-full px-3.5 py-2.5 border border-gray-300 dark:border-gray-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-slate-800 dark:text-white"
                    />
                  </div>

                  <div className="flex gap-3 pt-3">
                    <button
                      type="button"
                      onClick={() => setIsQuickModalOpen(false)}
                      className="flex-1 py-2.5 border border-gray-300 dark:border-gray-700 rounded-xl text-sm font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-slate-800 transition"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={creatingQuickClass}
                      className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-bold shadow-sm transition"
                    >
                      {creatingQuickClass ? "Creating..." : "Start Attendance"}
                    </button>
                  </div>
                </form>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* MODAL: FINISH SESSION & DELETE CLASS */}
        <AnimatePresence>
          {confirmFinishModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="bg-white dark:bg-slate-900 rounded-2xl shadow-xl max-w-md w-full p-6 border border-gray-200 dark:border-gray-800 text-center"
              >
                <div className="w-14 h-14 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-600 mx-auto flex items-center justify-center mb-4">
                  <AlertTriangle className="w-7 h-7" />
                </div>

                <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">
                  Attendance Report &amp; Class Options
                </h3>
                <p className="text-sm text-gray-600 dark:text-gray-300 mb-6">
                  Select whether you want to download the <strong>PDF Attendance Report</strong> while keeping your class saved, or delete the temporary class session from the system.
                </p>

                <div className="flex flex-col gap-2.5">
                  <button
                    onClick={() => {
                      setConfirmFinishModal(false);
                      exportAttendance("pdf", false);
                    }}
                    disabled={exporting}
                    className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-bold shadow-sm transition flex items-center justify-center gap-2"
                  >
                    <Download className="w-4 h-4" />
                    Download PDF Report (Keep Class Safe)
                  </button>
                  <button
                    onClick={() => {
                      setConfirmFinishModal(false);
                      exportAttendance("pdf", true);
                    }}
                    disabled={exporting}
                    className="w-full py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-semibold shadow-sm transition flex items-center justify-center gap-2"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Download PDF &amp; Delete Temporary Class
                  </button>
                  <button
                    onClick={() => setConfirmFinishModal(false)}
                    className="w-full py-2 border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-300 rounded-xl text-xs font-medium hover:bg-gray-50 dark:hover:bg-slate-800 transition"
                  >
                    Cancel
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* FULL-SCREEN PROJECTOR MODE OVERLAY */}
        <AnimatePresence>
          {isProjectorMode && sessionToken && currentClass && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 bg-slate-950 text-white flex flex-col justify-between p-5 sm:p-8 md:p-10 overflow-y-auto"
            >
              {/* Top Bar */}
              <div className="max-w-6xl w-full mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-1.5">
                    <span className="px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-xs font-bold inline-flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                      LIVE ATTENDANCE
                    </span>
                    <span className="px-3 py-1 rounded-full bg-white/10 text-blue-200 text-xs font-semibold">
                      Semester {currentClass.semester} • Section {currentClass.section}
                    </span>
                  </div>
                  <h2 className="text-2xl sm:text-3xl md:text-4xl font-black tracking-tight">
                    {currentClass.subject}
                  </h2>
                  <p className="text-sm text-slate-300 mt-0.5">{currentClass.name}</p>
                </div>

                <div className="flex items-center gap-4 self-start sm:self-auto">
                  <div className="bg-white/10 border border-white/15 rounded-2xl px-5 py-3 text-center">
                    <p className="text-3xl sm:text-4xl font-black text-emerald-400 leading-none">
                      {presentCount}
                      <span className="text-lg sm:text-xl text-slate-400 font-semibold">
                        {" "}
                        / {maxStudentsLimit && maxStudentsLimit > 0 ? maxStudentsLimit : attendanceList.length}
                      </span>
                    </p>
                    <p className="text-[11px] uppercase tracking-wider text-slate-300 font-semibold mt-1">
                      Marked Present
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setIsProjectorMode(false)}
                    className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-sm font-bold transition"
                    title="Exit Projector Mode (Esc)"
                  >
                    <Minimize2 className="w-4 h-4" />
                    <span className="hidden sm:inline">Exit</span>
                  </button>
                </div>
              </div>

              {/* Center Stage QR Code */}
              <div className="my-auto py-6 flex flex-col items-center justify-center text-center">
                <div className="bg-white p-5 sm:p-7 rounded-3xl shadow-2xl border-4 border-white/90">
                  <QRCodeSVG
                    value={`${typeof window !== "undefined" ? window.location.origin : ""}/student/attendance?session=${encodeURIComponent(dynamicQrCode || sessionToken || "")}`}
                    size={320}
                    level="M"
                    className="w-64 h-64 sm:w-80 sm:h-80 md:w-96 md:h-96"
                  />
                </div>

                <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                  <div className="inline-flex items-center gap-2.5 px-4 py-2 rounded-xl bg-blue-500/20 border border-blue-400/30 text-sm font-bold text-blue-200">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping" />
                    <span>Anti-Proxy Dynamic QR</span>
                    <span className="font-mono bg-slate-900 text-white px-2.5 py-0.5 rounded-lg">
                      Rotates in {countdownSeconds}s
                    </span>
                  </div>
                </div>

                <p className="mt-3 text-sm sm:text-base text-slate-300 max-w-md">
                  Scan this live QR code from your phone camera to mark your attendance immediately.
                </p>
              </div>

              {/* Bottom Controls */}
              <div className="max-w-6xl w-full mx-auto flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-white/10">
                <p className="text-xs text-slate-400">
                  Press <kbd className="px-2 py-0.5 rounded bg-white/10 text-slate-200 font-mono">Esc</kbd> to exit projector view
                </p>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={deactivateAttendance}
                    className="px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs sm:text-sm font-bold transition"
                  >
                    End &amp; Finalize Attendance
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsProjectorMode(false)}
                    className="px-4 py-2.5 rounded-xl bg-white text-slate-900 hover:bg-slate-100 text-xs sm:text-sm font-bold transition inline-flex items-center gap-1.5"
                  >
                    <Minimize2 className="w-4 h-4" />
                    Back to Dashboard
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </DashboardLayout>
  );
}
