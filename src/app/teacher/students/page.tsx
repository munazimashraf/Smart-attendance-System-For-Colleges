"use client";

import { useState, useEffect } from "react";
import DashboardLayout from "@/components/layout/dashboard-layout";
import { motion } from "framer-motion";
import { Users, Search, RefreshCw, BookOpen, GraduationCap, Filter } from "lucide-react";
import axios from "axios";
import toast from "react-hot-toast";

interface Student {
  id: string;
  name: string;
  email: string;
  avatar?: string;
  rollNumber?: string;
  courseName?: string;
  semester?: number;
  classes?: { id: string; name: string; subject: string; section: string; courseName?: string }[];
}

interface TeacherClass {
  id: string;
  name: string;
  subject: string;
  section: string;
  courseName?: string | null;
  semester?: number | null;
}

export default function TeacherStudentsPage() {
  const [students, setStudents] = useState<Student[]>([]);
  const [classes, setClasses] = useState<TeacherClass[]>([]);
  const [selectedClassId, setSelectedClassId] = useState<string>("ALL");
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    fetchStudents(selectedClassId);
  }, [selectedClassId]);

  const fetchStudents = async (classId?: string) => {
    try {
      setLoading(true);
      const url = classId && classId !== "ALL" 
        ? `/api/teacher/students?classId=${encodeURIComponent(classId)}`
        : "/api/teacher/students";
      const res = await axios.get(url);
      setStudents(res.data.students || []);
      if (res.data.classes) {
        setClasses(res.data.classes);
      }
    } catch (error) {
      console.error("Failed to fetch students:", error);
      toast.error("Failed to load students");
    } finally {
      setLoading(false);
    }
  };

  const handleSyncEnrollments = async () => {
    try {
      setSyncing(true);
      const res = await axios.post("/api/teacher/students");
      if (res.data.success) {
        toast.success(res.data.message || "Enrollments synced successfully!");
        await fetchStudents(selectedClassId);
      } else {
        toast.error("Could not sync enrollments");
      }
    } catch (error: any) {
      console.error("Sync error:", error);
      toast.error(error.response?.data?.error || "Failed to sync enrollments");
    } finally {
      setSyncing(false);
    }
  };

  const filteredStudents = students.filter(
    (s) =>
      s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (s.rollNumber && s.rollNumber.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (s.courseName && s.courseName.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-gradient-to-r from-indigo-600 via-purple-600 to-indigo-700 rounded-xl p-6 text-white shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4"
        >
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-white/10 backdrop-blur flex items-center justify-center">
              <Users className="w-7 h-7 text-white" />
            </div>
            <div>
              <h2 className="text-2xl font-bold">Enrolled Students</h2>
              <p className="text-indigo-100 text-sm mt-0.5">
                View student enrollments synchronized across your assigned courses and classes
              </p>
            </div>
          </div>

          <button
            onClick={handleSyncEnrollments}
            disabled={syncing}
            className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-white/20 hover:bg-white/30 backdrop-blur text-white text-sm font-semibold transition border border-white/20 disabled:opacity-50 self-start md:self-auto cursor-pointer"
            title="Synchronize all student course registrations with your classes"
          >
            <RefreshCw className={`w-4 h-4 ${syncing ? "animate-spin" : ""}`} />
            {syncing ? "Syncing Enrollments..." : "Sync Enrollments"}
          </button>
        </motion.div>

        {/* Filters and Controls */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white dark:bg-slate-900 rounded-xl shadow-sm border border-gray-200 dark:border-gray-800 p-4"
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {/* Class Filter */}
            <div className="md:col-span-1">
              <label className="block text-xs font-semibold text-gray-500 dark:text-gray-400 mb-1 flex items-center gap-1.5">
                <Filter className="w-3.5 h-3.5 text-indigo-500" /> Filter by Class / Subject
              </label>
              <select
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(e.target.value)}
                className="w-full px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-gray-50 dark:bg-slate-800 text-gray-900 dark:text-white text-sm font-medium focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
              >
                <option value="ALL">All Assigned Classes ({classes.length})</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.subject} - {c.name} {c.courseName ? `(${c.courseName})` : ""}
                  </option>
                ))}
              </select>
            </div>

            {/* Search Input */}
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-gray-500 dark:text-gray-400 mb-1 flex items-center gap-1.5">
                <Search className="w-3.5 h-3.5 text-indigo-500" /> Search Students
              </label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type="text"
                  placeholder="Search by student name, roll number, email, or course..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-gray-50 dark:bg-slate-800 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
                />
              </div>
            </div>
          </div>
        </motion.div>

        {/* Student List */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white dark:bg-slate-900 rounded-xl shadow-sm border border-gray-200 dark:border-gray-800 p-6"
        >
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-gray-100 dark:border-gray-800">
            <h3 className="text-lg font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <Users className="w-5 h-5 text-indigo-600" />
              Enrolled Students
              <span className="text-xs px-2 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 font-semibold">
                {filteredStudents.length} {filteredStudents.length === 1 ? "student" : "students"}
              </span>
            </h3>
            {selectedClassId !== "ALL" && (
              <span className="text-xs text-gray-500">
                Filtered by class:{" "}
                <span className="font-semibold text-gray-800 dark:text-gray-200">
                  {classes.find((c) => c.id === selectedClassId)?.subject || selectedClassId}
                </span>
              </span>
            )}
          </div>

          {loading ? (
            <div className="text-center py-12 text-gray-500 flex flex-col items-center justify-center gap-2">
              <RefreshCw className="w-6 h-6 animate-spin text-indigo-600" />
              <p className="text-sm">Loading enrolled students...</p>
            </div>
          ) : filteredStudents.length === 0 ? (
            <div className="text-center py-12 text-gray-500">
              <Users className="w-12 h-12 mx-auto text-gray-300 dark:text-gray-700 mb-2" />
              <p className="font-medium">No enrolled students found</p>
              <p className="text-xs text-gray-400 mt-1">
                Try clicking "Sync Enrollments" above to map registered students to your classes.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[600px] overflow-y-auto pr-1">
              {filteredStudents.map((student) => (
                <div
                  key={student.id}
                  className="flex flex-col p-4 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-slate-900 hover:border-indigo-300 dark:hover:border-indigo-700 transition shadow-sm"
                >
                  <div className="flex items-start gap-3">
                    <img
                      src={
                        student.avatar ||
                        `https://ui-avatars.com/api/?name=${encodeURIComponent(
                          student.name
                        )}&background=4F46E5&color=fff&bold=true`
                      }
                      alt={student.name}
                      className="w-11 h-11 rounded-full object-cover flex-shrink-0 border border-indigo-100 dark:border-indigo-900"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1">
                        <p className="font-bold text-gray-900 dark:text-white text-sm truncate">
                          {student.name}
                        </p>
                        {student.rollNumber && student.rollNumber !== "-" && (
                          <span className="text-[11px] px-2 py-0.5 rounded bg-blue-100 dark:bg-blue-900/40 text-blue-800 dark:text-blue-300 font-mono font-semibold flex-shrink-0">
                            {student.rollNumber}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-gray-500 dark:text-gray-400 truncate mt-0.5">
                        {student.email}
                      </p>
                      
                      {/* Course badge */}
                      {student.courseName && (
                        <div className="flex items-center gap-1.5 mt-2">
                          <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-md bg-purple-50 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300 font-semibold border border-purple-200 dark:border-purple-800">
                            <GraduationCap className="w-3 h-3" />
                            {student.courseName}
                            {student.semester ? ` (Sem ${student.semester})` : ""}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Classes enrolled with this teacher */}
                  {student.classes && student.classes.length > 0 && (
                    <div className="mt-3 pt-2.5 border-t border-gray-100 dark:border-gray-800">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 mb-1.5 flex items-center gap-1">
                        <BookOpen className="w-3 h-3" /> Attending Classes
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {student.classes.map((c, i) => (
                          <span
                            key={i}
                            className="text-[11px] px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 font-medium border border-indigo-100 dark:border-indigo-800/50"
                          >
                            {c.subject}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </motion.div>
      </div>
    </DashboardLayout>
  );
}
