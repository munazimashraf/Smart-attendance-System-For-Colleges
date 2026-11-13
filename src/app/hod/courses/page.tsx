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
  Trash2,
  UserCheck,
  UserX,
  AlertTriangle,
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
  teacherId: string | null;
  isAssigned: boolean;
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

interface Teacher {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
}

export default function CoursesPage() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [expandedCourse, setExpandedCourse] = useState<string | null>(null);

  // Add Subject / Course Modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [courseName, setCourseName] = useState("");
  const [isNewCourse, setIsNewCourse] = useState(true);
  const [subject, setSubject] = useState("");
  const [semester, setSemester] = useState(1);
  const [section, setSection] = useState("A");

  // Assign Teacher Modal
  const [assigningSubject, setAssigningSubject] = useState<{
    classId: string;
    subjectName: string;
    courseName: string;
    currentTeacherId?: string | null;
  } | null>(null);
  const [selectedTeacherId, setSelectedTeacherId] = useState("");

  // Delete Course Confirmation
  const [deletingCourseName, setDeletingCourseName] = useState<string | null>(null);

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
      });

      toast.success(`Subject "${subject}" added to course "${courseName}"! You can now assign a teacher to it.`);
      setSubject("");
      setShowAddModal(false);
      fetchCourses();
    } catch (err: any) {
      const msg = err?.response?.data?.error || "Failed to add subject";
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleAssignTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assigningSubject || !selectedTeacherId) {
      toast.error("Please select a teacher");
      return;
    }

    setSubmitting(true);
    try {
      const res = await axios.put("/api/courses", {
        classId: assigningSubject.classId,
        teacherId: selectedTeacherId,
      });

      toast.success(res.data.message || "Teacher assigned successfully!");
      setAssigningSubject(null);
      setSelectedTeacherId("");
      fetchCourses();
    } catch (err: any) {
      const msg = err?.response?.data?.error || "Failed to assign teacher";
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteSubject = async (classId: string, subjectName: string) => {
    if (!confirm(`Are you sure you want to remove the subject "${subjectName}"?`)) return;

    try {
      await axios.delete("/api/courses", { data: { classId } });
      toast.success(`Subject "${subjectName}" removed`);
      fetchCourses();
    } catch (err: any) {
      toast.error(err?.response?.data?.error || "Failed to delete subject");
    }
  };

  const handleDeleteCourse = async (name: string) => {
    try {
      await axios.delete("/api/courses", { data: { courseName: name } });
      toast.success(`Course "${name}" and all its subjects deleted`);
      setDeletingCourseName(null);
      fetchCourses();
    } catch (err: any) {
      toast.error(err?.response?.data?.error || "Failed to delete course");
    }
  };

  const openAddForCourse = (name: string) => {
    setCourseName(name);
    setIsNewCourse(false);
    setShowAddModal(true);
  };

  const openAssignModal = (s: Subject, course: string) => {
    setAssigningSubject({
      classId: s.id,
      subjectName: s.subject,
      courseName: course,
      currentTeacherId: s.teacherId,
    });
    setSelectedTeacherId(s.teacherId || (teachers.length > 0 ? teachers[0].id : ""));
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
                Add courses, add subjects, and assign or change teachers per subject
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
              Add your first course (e.g. MCA, B.Tech CSE) and subjects. Teachers can be assigned to each subject after adding!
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

                      {/* Remove Course Option */}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setDeletingCourseName(course.courseName);
                        }}
                        title="Remove Course"
                        className="p-1.5 text-gray-400 hover:text-red-600 dark:hover:text-red-400 rounded-lg transition hover:bg-red-50 dark:hover:bg-red-950/30"
                      >
                        <Trash2 className="w-4 h-4" />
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
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                          {course.subjects.map((s) => (
                            <div
                              key={s.id}
                              className="bg-white dark:bg-slate-900 rounded-xl p-4 border border-gray-200 dark:border-gray-800 space-y-3 shadow-sm flex flex-col justify-between"
                            >
                              <div>
                                <div className="flex items-start justify-between gap-2">
                                  <div className="min-w-0">
                                    <h4 className="font-bold text-gray-900 dark:text-white text-sm truncate">
                                      {s.subject}
                                    </h4>
                                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                                      Semester {s.semester} • Section {s.section}
                                    </p>
                                  </div>
                                  <button
                                    onClick={() => handleDeleteSubject(s.id, s.subject)}
                                    title="Delete Subject"
                                    className="text-gray-400 hover:text-red-600 p-1 rounded transition"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>

                              {/* Teacher Info & Assign/Change Action */}
                              <div className="pt-2.5 border-t border-gray-100 dark:border-gray-800 space-y-2">
                                <div className="flex items-center justify-between text-xs">
                                  <span className="text-gray-500">Teacher:</span>
                                  {s.isAssigned ? (
                                    <span className="font-semibold text-gray-800 dark:text-gray-200 flex items-center gap-1">
                                      <UserCheck className="w-3.5 h-3.5 text-green-600" />
                                      {s.teacher}
                                    </span>
                                  ) : (
                                    <span className="font-medium text-amber-600 dark:text-amber-400 flex items-center gap-1">
                                      <UserX className="w-3.5 h-3.5" />
                                      Unassigned
                                    </span>
                                  )}
                                </div>

                                <div className="flex items-center justify-between gap-2 pt-1">
                                  <span className="text-[11px] text-gray-500 flex items-center gap-1">
                                    <Users className="w-3 h-3 text-blue-600" />
                                    {s.enrolledCount} enrolled
                                  </span>

                                  <button
                                    onClick={() => openAssignModal(s, course.courseName)}
                                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                                      s.isAssigned
                                        ? "bg-gray-100 hover:bg-gray-200 text-gray-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-gray-300"
                                        : "bg-blue-600 hover:bg-blue-700 text-white"
                                    }`}
                                  >
                                    {s.isAssigned ? "Change Teacher" : "Assign Teacher"}
                                  </button>
                                </div>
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

        {/* Add Course/Subject Modal (NO TEACHER REQUIRED) */}
        <AnimatePresence>
          {showAddModal && (
            <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-6 space-y-5 shadow-2xl border border-gray-200 dark:border-gray-800"
              >
                <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-gray-800">
                  <div className="flex items-center gap-2.5">
                    <BookOpen className="w-6 h-6 text-blue-600" />
                    <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                      {isNewCourse ? "Add Course & Subject" : `Add Subject to ${courseName}`}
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
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                      Course Name (Program) *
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
                    <p className="text-xs text-blue-600 dark:text-blue-400 mt-1">
                      ℹ️ Teachers are assigned individually per subject after adding.
                    </p>
                  </div>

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

        {/* Assign / Change Teacher Modal */}
        <AnimatePresence>
          {assigningSubject && (
            <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-6 space-y-5 shadow-2xl border border-gray-200 dark:border-gray-800"
              >
                <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-gray-800">
                  <div>
                    <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                      Assign Teacher
                    </h3>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                      {assigningSubject.courseName} - {assigningSubject.subjectName}
                    </p>
                  </div>
                  <button
                    onClick={() => setAssigningSubject(null)}
                    className="text-gray-400 hover:text-gray-600 text-lg font-bold"
                  >
                    ×
                  </button>
                </div>

                <form onSubmit={handleAssignTeacher} className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                      Select Teacher *
                    </label>
                    {teachers.length === 0 ? (
                      <p className="text-xs text-red-500">
                        No teachers found. Please add a teacher from the dashboard first.
                      </p>
                    ) : (
                      <select
                        value={selectedTeacherId}
                        onChange={(e) => setSelectedTeacherId(e.target.value)}
                        className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-xl dark:bg-slate-800 dark:text-white focus:ring-2 focus:ring-blue-500 text-sm"
                        required
                      >
                        <option value="">-- Choose Teacher --</option>
                        {teachers.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.firstName} {t.lastName} ({t.email})
                          </option>
                        ))}
                      </select>
                    )}
                  </div>

                  <div className="pt-2 flex gap-3">
                    <button
                      type="button"
                      onClick={() => setAssigningSubject(null)}
                      className="flex-1 py-2.5 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-xl font-medium"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={submitting || !selectedTeacherId}
                      className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-semibold flex items-center justify-center gap-2 disabled:opacity-50"
                    >
                      {submitting ? (
                        <>
                          <Loader className="w-4 h-4 animate-spin" />
                          <span>Saving...</span>
                        </>
                      ) : (
                        <span>Confirm Teacher</span>
                      )}
                    </button>
                  </div>
                </form>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Delete Course Confirmation Dialog */}
        <AnimatePresence>
          {deletingCourseName && (
            <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="bg-white dark:bg-slate-900 rounded-2xl max-w-sm w-full p-6 space-y-4 shadow-2xl border border-red-200 dark:border-red-900 text-center"
              >
                <div className="w-12 h-12 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto">
                  <AlertTriangle className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                    Remove Course?
                  </h3>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                    Are you sure you want to delete course <strong className="text-red-600">{deletingCourseName}</strong> and all its subjects? This action cannot be undone.
                  </p>
                </div>

                <div className="flex gap-3 pt-2">
                  <button
                    onClick={() => setDeletingCourseName(null)}
                    className="flex-1 py-2.5 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-xl font-medium text-sm"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => handleDeleteCourse(deletingCourseName)}
                    className="flex-1 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-xl font-semibold text-sm"
                  >
                    Delete Course
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </div>
    </DashboardLayout>
  );
}
