"use client";

import { useState, useEffect } from "react";
import DashboardLayout from "@/components/layout/dashboard-layout";
import { motion } from "framer-motion";
import { CheckCircle, Users, QrCode, Download } from "lucide-react";
import { classesApi, attendanceApi } from "@/lib/api";
import toast from "react-hot-toast";
import { QRCodeSVG } from "qrcode.react";
import axios from "axios";

import { useSession } from "next-auth/react";

export default function TeacherAttendancePage() {
  const { data: session } = useSession();
  const [availableClasses, setAvailableClasses] = useState<any[]>([]);
  const [currentClass, setCurrentClass] = useState<any>(null);
  const [attendanceList, setAttendanceList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [markingAttendance, setMarkingAttendance] = useState(false);
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [qrActive, setQrActive] = useState(false);
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [savingStudentId, setSavingStudentId] = useState<string | null>(null);

  useEffect(() => {
    fetchCurrentClass();
  }, []);

  const fetchCurrentClass = async () => {
    try {
      setLoading(true);
      const urlParams = new URLSearchParams(window.location.search);
      const classId = urlParams.get("classId");

      const allClasses = await classesApi.getAll();
      
      // If the user is a teacher, only show their classes. If HOD/ADMIN, show all.
      const userRole = (session?.user as any)?.role;
      const userId = (session?.user as any)?.id;
      
      let filteredClasses = allClasses;
      if (userRole === "TEACHER" && userId) {
        filteredClasses = allClasses.filter((c: any) => c.teacherId === userId);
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
    try {
      setLoading(true);
      const students = await classesApi.getStudents(selectedClass.id);
      setAttendanceList(students || []);
    } catch (error) {
      toast.error("Failed to load students for this class");
    } finally {
      setLoading(false);
    }
  };

  const refreshAttendanceStatus = async () => {
    if (!currentClass) return;
    try {
      const response = await axios.get(`/api/attendance/mark?classId=${currentClass.id}&date=${selectedDate}`);
      const presentIds = new Set(
        response.data
          .filter((record: any) => record.status === "PRESENT")
          .map((record: any) => record.studentId)
      );
      setAttendanceList((students) =>
        students.map((student) => ({ ...student, marked: presentIds.has(student.id) }))
      );
    } catch (error) {
      console.error("Failed to refresh attendance status:", error);
    }
  };

  const markStudentPresent = async (studentId: string) => {
    if (!currentClass) return;
    try {
      setSavingStudentId(studentId);
      await axios.post("/api/attendance/mark", {
        studentId,
        classId: currentClass.id,
        status: "PRESENT",
        date: selectedDate,
      });
      setAttendanceList((students) =>
        students.map((student) => student.id === studentId ? { ...student, marked: true } : student)
      );
      toast.success("Student marked present");
    } catch (error: any) {
      toast.error(error?.response?.data?.error || "Could not mark attendance");
    } finally {
      setSavingStudentId(null);
    }
  };

  const exportPresentStudents = async () => {
    if (!currentClass) return;
    const date = selectedDate;
    try {
      const response = await axios.post(
        "/api/export/attendance",
        { startDate: date, endDate: date, classId: currentClass.id, format: "excel", presentOnly: true },
        { responseType: "blob" }
      );
      const url = window.URL.createObjectURL(response.data);
      const link = document.createElement("a");
      link.href = url;
      link.download = `present_students_${date}.xlsx`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success("Present students Excel file downloaded");
    } catch (error) {
      console.error("Export present students error:", error);
      toast.error("Could not export present students");
    }
  };

  const activateAttendance = async () => {
    if (!currentClass) return;
    try {
      setMarkingAttendance(true);
      const session = await attendanceApi.startSession(currentClass.id);
      setSessionToken(session.token);
      setQrActive(true);
      toast.success("Attendance QR activated");
    } catch (error: any) {
      toast.error(error?.response?.data?.error || "Could not activate attendance");
    } finally {
      setMarkingAttendance(false);
    }
  };

  useEffect(() => {
    if (!qrActive || !currentClass) return;

    const rotateQr = async () => {
      try {
        const session = await attendanceApi.startSession(currentClass.id);
        setSessionToken(session.token);
      } catch (error) {
        console.error("QR rotation error:", error);
        setQrActive(false);
        setSessionToken(null);
        toast.error("Attendance QR stopped because the class time slot ended");
      }
    };

    const intervalId = window.setInterval(rotateQr, 3000);
    const attendanceIntervalId = window.setInterval(refreshAttendanceStatus, 3000);
    refreshAttendanceStatus();
    return () => {
      window.clearInterval(intervalId);
      window.clearInterval(attendanceIntervalId);
    };
  }, [currentClass, qrActive, selectedDate]);

  const deactivateAttendance = async () => {
    if (!currentClass) return;
    try {
      await attendanceApi.stopSession(currentClass.id);
      setSessionToken(null);
      setQrActive(false);
      toast.success("Attendance QR deactivated");
    } catch (error: any) {
      toast.error(error?.response?.data?.error || "Could not deactivate attendance");
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Class Info */}
        {currentClass && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-gradient-to-r from-blue-600 to-purple-600 rounded-xl p-6 text-white"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-2xl font-bold">{currentClass.subject}</h2>
                <p className="text-blue-100 mt-1">
                  {currentClass.section} • {currentClass.timetableEntries?.[0]?.room || "Room not assigned"}
                </p>
              </div>
              <div className="text-right">
                <p className="text-4xl font-bold">{attendanceList.length}</p>
                <p className="text-blue-100">Students</p>
              </div>
            </div>
          </motion.div>
        )}

        {/* Class Selection UI */}
        {!currentClass && !loading && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white dark:bg-slate-900 rounded-xl p-8 shadow-sm max-w-2xl mx-auto"
          >
            <div className="text-center mb-8">
              <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Select a Class</h2>
              <p className="text-gray-500 mt-2">Which class and semester are you taking attendance for?</p>
            </div>

            {availableClasses.length === 0 ? (
              <div className="text-center p-6 bg-slate-50 dark:bg-slate-800 rounded-lg">
                <p className="text-gray-500">No classes assigned to you.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {availableClasses.map((cls) => (
                  <button
                    key={cls.id}
                    onClick={() => handleClassSelection(cls)}
                    className="p-4 border border-gray-200 dark:border-gray-700 rounded-xl hover:border-blue-500 hover:ring-1 hover:ring-blue-500 transition text-left"
                  >
                    <h3 className="font-bold text-gray-900 dark:text-white text-lg">
                      {cls.subject}
                    </h3>
                    <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                      {cls.name} (Section {cls.section})
                    </p>
                    <div className="mt-3 inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400">
                      Semester {cls.semester}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </motion.div>
        )}

        {loading && <div className="text-center py-8">Loading...</div>}

        {!loading && currentClass && (
          <>
            {/* QR Attendance Section */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.2 }}
              className="bg-white dark:bg-slate-900 rounded-lg shadow-sm p-6"
            >
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2">
                    Classroom QR Attendance
                  </h3>
                  <p className="text-gray-600 dark:text-gray-400">
                    Activate this QR code. Students log in, scan it, and only the student who scans is marked present.
                  </p>
                </div>
                <button
                  onClick={activateAttendance}
                  disabled={markingAttendance}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 font-semibold"
                >
                  <QrCode className="w-5 h-5" />
                  {markingAttendance ? "Activating..." : sessionToken ? "Refresh QR" : "Activate QR"}
                </button>
                {sessionToken && (
                  <button onClick={deactivateAttendance} className="inline-flex items-center justify-center gap-2 px-5 py-3 bg-red-600 text-white rounded-lg hover:bg-red-700 font-semibold">
                    Deactivate QR
                  </button>
                )}
              </div>
              {sessionToken ? (
                <div className="mt-6 flex flex-col items-center gap-4">
                  <div className="bg-white p-4 rounded-xl shadow-inner">
                    <QRCodeSVG value={`${window.location.origin}/student/attendance?session=${sessionToken}`} size={240} />
                  </div>
                  <p className="text-sm text-gray-500 text-center">
                    This QR code changes automatically every 3 seconds. Students must scan the currently displayed code.
                  </p>
                </div>
              ) : (
                <div className="mt-6 p-8 rounded-xl bg-slate-50 dark:bg-slate-800 text-center text-gray-500">
                  Click “Activate QR” when you are ready to take attendance.
                </div>
              )}
            </motion.div>

            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="bg-white dark:bg-slate-900 rounded-lg shadow-sm p-6"
            >
              <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2">Manual Attendance</h3>
              <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
                Choose a date and mark students present individually. This works without QR scanning.
              </p>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Attendance date
              </label>
              <input
                type="date"
                value={selectedDate}
                onChange={(event) => setSelectedDate(event.target.value)}
                className="px-4 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg dark:bg-slate-800 dark:text-white"
              />
            </motion.div>

            {/* Attendance List */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
              className="bg-white dark:bg-slate-900 rounded-lg shadow-sm p-6"
            >
              <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
                <Users className="w-5 h-5" />
                Attendance Status
                <button
                  onClick={exportPresentStudents}
                  className="ml-auto inline-flex items-center gap-2 px-3 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 text-sm font-semibold"
                >
                  <Download className="w-4 h-4" />
                  Export Present Students
                </button>
              </h3>

              <div className="space-y-2 max-h-96 overflow-y-auto">
                {attendanceList.map((student) => (
                  <div
                    key={student.id}
                    className="flex items-center justify-between p-3 rounded-lg border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-slate-800 transition"
                  >
                    <div className="flex items-center gap-3">
                      <img
                        src={`https://ui-avatars.com/api/?name=${student.name}`}
                        alt={student.name}
                        className="w-10 h-10 rounded-full"
                      />
                      <div>
                        <p className="font-semibold text-gray-900 dark:text-white">
                          {student.name}
                        </p>
                        <p className="text-sm text-gray-600 dark:text-gray-400">
                          {student.email}
                        </p>
                      </div>
                    </div>

                    {student.marked ? (
                      <motion.div
                        initial={{ scale: 0.8, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        className="flex items-center gap-2 px-3 py-1 bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 rounded-lg text-sm font-semibold"
                      >
                        <CheckCircle className="w-4 h-4" />
                        Present
                      </motion.div>
                    ) : (
                      <button
                        onClick={() => markStudentPresent(student.id)}
                        disabled={savingStudentId === student.id}
                        className="px-3 py-1 bg-blue-600 text-white rounded-lg text-sm font-semibold hover:bg-blue-700 disabled:opacity-50"
                      >
                        {savingStudentId === student.id ? "Saving..." : "Mark Present"}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </motion.div>
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
