"use client";

import { useState, useEffect } from "react";
import DashboardLayout from "@/components/layout/dashboard-layout";
import { motion, AnimatePresence } from "framer-motion";
import {
  GraduationCap,
  BookOpen,
  Plus,
  Users,
  ChevronDown,
  ChevronUp,
  Loader,
} from "lucide-react";
import axios from "axios";
import toast from "react-hot-toast";

interface Subject {
  id: string;
  subject: string;
  section: string;
  semester: number;
  department: string;
  teacher: string;
  teacherId: string;
  enrolledCount: number;
  createdAt: string;
}

interface Course {
  courseName: string;
  department: string;
  totalSubjects: number;
  totalStudents: number;
  subjects: Subject[];
}

export default function CoursesPage() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [teachers, setTeachers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [expandedCourse, setExpandedCourse] = useState<string | null>(null);

  // Form states
  const [courseName, setCourseName] = useState("");
  const [isNewCourse, setIsNewCourse] = useState(true);
  const [subject, setSubject] = useState("");
  const [semester, setSemester] = useState(1);
  const [section, setSection] = useState("A");
  const [teacherId, setTeacherId] = useState("");
  const [showAddModal, setShowAddModal] = useState(false);

  useEffect(() => {
    fetchCourses();
    fetchTeachers();
  }, []);

  const fetchCourses = async () => {
    try {
      setLoading(true);
      const res = await axios.get("/api/courses");
      setCourses(res.data);
      if (res.data.length > 0 && !expandedCourse) {
        setExpandedCourse(res.data[0].courseName);
      }
    } catch (err) {
      console.error("Failed to load courses:", err);
      toast.error("Failed to load courses");
    } finally {
      setLoading(false);
    }
  };

  const fetchTeachers = async () => {
    try {
      const res = await axios.get("/api/teachers");
      setTeachers(res.data);
      if (res.data.length > 0 && !teacherId) {
        setTeacherId(res.data[0].id);
      }
    } catch (err) {
      console.error("Failed to load teachers:", err);
    }
  };

  const handleAddSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseName.trim() || !subject.trim()) {
      toast.error("Course name and Subject name are required");
      return;
    }

    setSubmitting(true);
    try {
      await axios.post("/api/courses", {
        courseName: courseName.trim(),
        subject: subject.trim(),
        semester: Number(semester),
        section: section.trim() || "A",
        teacherId: teacherId || undefined,
      });

      toast.success(`Subject "${subject}" added to course "${courseName}"!`);
      setSubject("");
      setShowAddModal(false);
      fetchCourses();
    } catch (err: any) {
      const msg = err?.response?.data?.error || "Failed to add course subject";
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const openAddForCourse = (name: string) => {
    setCourseName(name);
    setIsNewCourse(false);
    setShowAddModal(true);
  };

  return (
    <DashboardLayout>
      <div className="space-y-6 max-w-6xl mx-auto">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 rounded-2xl p-6 text-white shadow-lg flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
        >
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-white/20 backdrop-blur rounded-xl flex items-center justify-center">
              <GraduationCap className="w-7 h-7 text-white" />
            </div>
            <div>
              <h2 className="text-2xl font-bold">Courses & Subjects</h2>
              <p className="text-blue-100 text-sm mt-0.5">
                Manage academic degree courses and their curriculum subjects
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              setCourseName("");
              setIsNewCourse(true);
              setShowAddModal(true);
            }}
            className="flex items-center justify-center gap-2 px-5 py-2.5 bg-white text-blue-700 hover:bg-blue-50 font-semibold rounded-xl shadow transition text-sm flex-shrink-0"
          >
            <Plus className="w-4 h-4" />
            Add Course / Subject
          </button>
        </motion.div>

        {/* Courses List */}
        {loading ? (
          <div className="text-center py-16 text-gray-500 flex items-center justify-center gap-2">
            <Loader className="w-5 h-5 animate-spin" />
            <span>Loading courses and subjects...</span>
          </div>
        ) : courses.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-12 text-center border border-dashed border-gray-300 dark:border-gray-700 space-y-4">
            <BookOpen className="w-12 h-12 mx-auto text-gray-400" />
            <h3 className="text-lg font-bold text-gray-800 dark:text-gray-200">
              No Courses Created Yet
            </h3>
            <p className="text-sm text-gray-500 max-w-md mx-auto">
              Add your first course (e.g. MCA, B.Tech CSE) and subjects so that students can be enrolled into all subjects in one click.
            </p>
            <button
              onClick={() => {
                setCourseName("");
                setIsNewCourse(true);
                setShowAddModal(true);
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-medium transition text-sm"
            >
              <Plus className="w-4 h-4" />
              Create First Course
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {courses.map((course) => {
              const isExpanded = expandedCourse === course.courseName;
              return (
                <div
                  key={course.courseName}
                  className="bg-white dark:bg-slate-900 rounded-2xl border border-gray-200 dark:border-gray-800 shadow-sm overflow-hidden"
                >
                  {/* Course Header Bar */}
                  <div className="p-5 flex items-center justify-between gap-4 cursor-pointer hover:bg-gray-50/50 dark:hover:bg-slate-800/40 transition">
                    <div
                      className="flex items-center gap-3.5 flex-1 min-w-0"
                      onClick={() =>
                        setExpandedCourse(isExpanded ? null : course.courseName)
                      }
                    >
                      <div className="w-11 h-11 bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 rounded-xl flex items-center justify-center font-bold text-base flex-shrink-0">
                        {course.courseName.slice(0, 3).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2.5">
                          <h3 className="text-lg font-bold text-gray-900 dark:text-white truncate">
                            {course.courseName}
                          </h3>
                          <span className="text-xs px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300 font-medium">
                            {course.totalSubjects} {course.totalSubjects === 1 ? "Subject" : "Subjects"}
                          </span>
                        </div>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 flex items-center gap-2">
                          <span>Department: {course.department}</span>
                          <span>•</span>
                          <span className="flex items-center gap-1 text-green-600 dark:text-green-400 font-medium">
                            <Users className="w-3.5 h-3.5" />
                            {course.totalStudents} Enrolled {course.totalStudents === 1 ? "Student" : "Students"}
                          </span>
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 flex-shrink-0">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          openAddForCourse(course.courseName);
                        }}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 hover:bg-blue-100 dark:bg-blue-900/30 dark:hover:bg-blue-900/50 text-blue-700 dark:text-blue-300 rounded-lg text-xs font-semibold transition"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Add Subject
                      </button>
                      <button
                        onClick={() =>
                          setExpandedCourse(isExpanded ? null : course.courseName)
                        }
                        className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                      >
                        {isExpanded ? (
                          <ChevronUp className="w-5 h-5" />
                        ) : (
                          <ChevronDown className="w-5 h-5" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Subjects Accordion */}
                  <AnimatePresence>
                    {isExpanded && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        className="border-t border-gray-100 dark:border-gray-800 bg-gray-50/40 dark:bg-slate-950/40 p-5"
                      >
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                          {course.subjects.map((s) => (
                            <div
                              key={s.id}
                              className="bg-white dark:bg-slate-900 rounded-xl p-4 border border-gray-200 dark:border-gray-800 space-y-2.5 shadow-sm"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <h4 className="font-bold text-gray-900 dark:text-white text-sm truncate">
                                    {s.subject}
                                  </h4>
                                  <p className="text-xs text-gray-500 dark:text-gray-400">
                                    Semester {s.semester} • Section {s.section}
                                  </p>
                                </div>
                                <span className="text-[11px] px-2 py-0.5 rounded bg-gray-100 dark:bg-slate-800 text-gray-700 dark:text-gray-300 font-medium">
                                  Sem {s.semester}
                                </span>
                              </div>

                              <div className="pt-2 border-t border-gray-100 dark:border-gray-800 text-xs flex items-center justify-between text-gray-600 dark:text-gray-400">
                                <span>Teacher: <strong className="text-gray-800 dark:text-gray-200">{s.teacher}</strong></span>
                                <span className="flex items-center gap-1 font-semibold text-blue-600 dark:text-blue-400">
                                  <Users className="w-3.5 h-3.5" />
                                  {s.enrolledCount}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        )}

        {/* Add Modal */}
        <AnimatePresence>
          {showAddModal && (
            <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="bg-white dark:bg-slate-900 rounded-2xl max-w-lg w-full p-6 space-y-5 shadow-2xl border border-gray-200 dark:border-gray-800"
              >
                <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-gray-800">
                  <div className="flex items-center gap-2.5">
                    <BookOpen className="w-6 h-6 text-blue-600" />
                    <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                      {isNewCourse ? "Create Course & Subject" : `Add Subject to ${courseName}`}
                    </h3>
                  </div>
                  <button
                    onClick={() => setShowAddModal(false)}
                    className="text-gray-400 hover:text-gray-600 text-lg font-bold"
                  >
                    ×
                  </button>
                </div>

                <form onSubmit={handleAddSubject} className="space-y-4">
                  {/* Course Name */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                      Course Name (Degree / Program) *
                    </label>
                    <input
                      type="text"
                      value={courseName}
                      onChange={(e) => setCourseName(e.target.value)}
                      placeholder="e.g. MCA, B.Tech CSE, M.Tech, BCA"
                      required
                      className="w-full px-4 py-2.5 border border-gray-300 dark:border-gray-600 rounded-xl dark:bg-slate-800 dark:text-white focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  {/* Subject Name */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                      Subject Name *
                    </label>
                    <input
                      type="text"
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      placeholder="e.g. DBMS, Operating Systems, Computer Networks"
                      required
                      className="w-full px-4 py-2.5 border border-gray-300 dark:border-gray-600 rounded-xl dark:bg-slate-800 dark:text-white focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  {/* Semester & Section */}
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                        Semester *
                      </label>
                      <input
                        type="number"
                        min="1"
                        max="8"
                        value={semester}
                        onChange={(e) => setSemester(Number(e.target.value))}
                        className="w-full px-4 py-2.5 border border-gray-300 dark:border-gray-600 rounded-xl dark:bg-slate-800 dark:text-white focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                        Section
                      </label>
                      <input
                        type="text"
                        value={section}
                        onChange={(e) => setSection(e.target.value)}
                        placeholder="A"
                        className="w-full px-4 py-2.5 border border-gray-300 dark:border-gray-600 rounded-xl dark:bg-slate-800 dark:text-white focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                  </div>

                  {/* Assigned Teacher */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                      Assigned Teacher (Optional)
                    </label>
                    <select
                      value={teacherId}
                      onChange={(e) => setTeacherId(e.target.value)}
                      className="w-full px-4 py-2.5 border border-gray-300 dark:border-gray-600 rounded-xl dark:bg-slate-800 dark:text-white focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="">-- Assign Later / Any Teacher --</option>
                      {teachers.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.firstName} {t.lastName} ({t.email})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="pt-3 flex gap-3">
                    <button
                      type="button"
                      onClick={() => setShowAddModal(false)}
                      className="flex-1 py-2.5 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-xl font-medium"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-semibold flex items-center justify-center gap-2 disabled:opacity-50"
                    >
                      {submitting ? (
                        <>
                          <Loader className="w-4 h-4 animate-spin" />
                          <span>Saving...</span>
                        </>
                      ) : (
                        <span>Save Subject</span>
                      )}
                    </button>
                  </div>
                </form>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </div>
    </DashboardLayout>
  );
}
