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
  Clock,
  Calendar,
  MapPin,
  Edit,
  Edit2,
  RefreshCw,
  Check,
  X,
} from "lucide-react";
import axios from "axios";
import toast from "react-hot-toast";
import { formatTimeOnly } from "@/lib/timetable";

const DAYS_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

interface TimetableSlot {
  id?: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  room?: string | null;
}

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
  schedule?: TimetableSlot[];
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

interface SlotDraft {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  room: string;
}

function normalizeTimeForInput(val: string | Date | undefined, fallback: string = "10:00"): string {
  if (!val) return fallback;
  if (typeof val === "string") {
    // If it's already HH:MM
    if (/^\d{2}:\d{2}$/.test(val)) return val;
    // If it's an ISO string (e.g. 1970-01-01T10:00:00.000Z)
    const match = val.match(/T(\d{2}):(\d{2})/);
    if (match) return `${match[1]}:${match[2]}`;
  }
  try {
    const d = new Date(val);
    const hrs = String(d.getUTCHours()).padStart(2, "0");
    const mins = String(d.getUTCMinutes()).padStart(2, "0");
    return `${hrs}:${mins}`;
  } catch {
    return fallback;
  }
}

export default function CoursesPage() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [syncingMca3, setSyncingMca3] = useState(false);
  const [expandedCourse, setExpandedCourse] = useState<string | null>(null);

  // Add Subject / Course Modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [courseName, setCourseName] = useState("");
  const [isNewCourse, setIsNewCourse] = useState(true);
  const [subject, setSubject] = useState("");
  const [semester, setSemester] = useState(1);
  const [section, setSection] = useState("A");
  const [initialTeacherId, setInitialTeacherId] = useState("");
  const [slots, setSlots] = useState<SlotDraft[]>([
    { dayOfWeek: 1, startTime: "10:00", endTime: "11:00", room: "" },
  ]);

  // Edit / Assign Teacher & Timetable Modal
  const [editingSubject, setEditingSubject] = useState<{
    classId: string;
    subjectName: string;
    courseName: string;
    currentTeacherId?: string | null;
    slots: SlotDraft[];
  } | null>(null);
  const [selectedTeacherId, setSelectedTeacherId] = useState("");
  const [editSlots, setEditSlots] = useState<SlotDraft[]>([]);

  // Delete Course Confirmation
  const [deletingCourseName, setDeletingCourseName] = useState<string | null>(null);

  // Rename Course Modal
  const [renamingCourse, setRenamingCourse] = useState<string | null>(null);
  const [newCourseNameInput, setNewCourseNameInput] = useState("");
  const [renamingLoading, setRenamingLoading] = useState(false);

  // Allot Timings Loading
  const [allottingCourseName, setAllottingCourseName] = useState<string | null>(null);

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

  const handleSyncOfficialCourses = async () => {
    try {
      setSyncingMca3(true);
      const res = await axios.post("/api/timetable");
      toast.success(res.data?.message || "MCA 3rd Sem course & subjects synced to database!", { duration: 6000 });
      await fetchCourses();
      await fetchTeachers();
      setExpandedCourse("MCA 3rd Sem");
    } catch (err: any) {
      toast.error(err?.response?.data?.error || "Failed to sync course subjects");
    } finally {
      setSyncingMca3(false);
    }
  };

  const openRenameModal = (courseName: string) => {
    setRenamingCourse(courseName);
    setNewCourseNameInput(courseName);
  };

  const handleRenameCourse = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!renamingCourse || !newCourseNameInput.trim()) return;
    if (renamingCourse.trim() === newCourseNameInput.trim()) {
      setRenamingCourse(null);
      return;
    }

    try {
      setRenamingLoading(true);
      const res = await axios.post("/api/courses/rename", {
        oldCourseName: renamingCourse,
        newCourseName: newCourseNameInput.trim(),
      });
      toast.success(res.data?.message || "Course renamed successfully!");
      const updatedName = newCourseNameInput.trim();
      setRenamingCourse(null);
      setExpandedCourse(updatedName);
      await fetchCourses();
    } catch (err: any) {
      toast.error(err?.response?.data?.error || "Failed to rename course");
    } finally {
      setRenamingLoading(false);
    }
  };

  const handleAllotTimings = async (courseName: string) => {
    try {
      setAllottingCourseName(courseName);
      const res = await axios.post("/api/courses/allot-timings", { courseName });
      toast.success(res.data?.message || `Timetable timings allotted to ${courseName}!`, { duration: 6000 });
      await fetchCourses();
    } catch (err: any) {
      toast.error(err?.response?.data?.error || "Failed to allot timings");
    } finally {
      setAllottingCourseName(null);
    }
  };

  // Add slot to Add Modal
  const handleAddSlot = () => {
    setSlots((prev) => [
      ...prev,
      { dayOfWeek: 1, startTime: "11:00", endTime: "12:00", room: "" },
    ]);
  };

  const handleRemoveSlot = (index: number) => {
    if (slots.length <= 1) {
      toast.error("At least one schedule slot is recommended");
      return;
    }
    setSlots((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSlotChange = (index: number, field: keyof SlotDraft, value: any) => {
    setSlots((prev) =>
      prev.map((slot, i) => (i === index ? { ...slot, [field]: value } : slot))
    );
  };

  // Add slot to Edit Modal
  const handleAddEditSlot = () => {
    setEditSlots((prev) => [
      ...prev,
      { dayOfWeek: 1, startTime: "11:00", endTime: "12:00", room: "" },
    ]);
  };

  const handleRemoveEditSlot = (index: number) => {
    if (editSlots.length <= 1) {
      toast.error("At least one schedule slot is required");
      return;
    }
    setEditSlots((prev) => prev.filter((_, i) => i !== index));
  };

  const handleEditSlotChange = (index: number, field: keyof SlotDraft, value: any) => {
    setEditSlots((prev) =>
      prev.map((slot, i) => (i === index ? { ...slot, [field]: value } : slot))
    );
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
        teacherId: initialTeacherId || undefined,
        slots,
      });

      toast.success(
        `Subject "${subject}" added to course "${courseName}" with ${slots.length} schedule slot(s)!`
      );
      setSubject("");
      setInitialTeacherId("");
      setSlots([{ dayOfWeek: 1, startTime: "10:00", endTime: "11:00", room: "" }]);
      setShowAddModal(false);
      fetchCourses();
    } catch (err: any) {
      const msg = err?.response?.data?.error || "Failed to add subject";
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveEditSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSubject) return;

    setSubmitting(true);
    try {
      await axios.put("/api/courses", {
        classId: editingSubject.classId,
        teacherId: selectedTeacherId !== undefined ? selectedTeacherId : "",
        slots: editSlots,
      });

      toast.success("Subject teacher and timetable schedule updated successfully!");
      setEditingSubject(null);
      setSelectedTeacherId("");
      setEditSlots([]);
      fetchCourses();
    } catch (err: any) {
      const msg = err?.response?.data?.error || "Failed to update subject";
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleUnassignTeacher = async (classId: string, subjectName: string, teacherName: string) => {
    if (!confirm(`Are you sure you want to remove teacher ${teacherName} from "${subjectName}"?`)) return;

    try {
      await axios.post("/api/teachers/unassign", { classId });
      toast.success(`Removed teacher ${teacherName} from "${subjectName}"`);
      fetchCourses();
    } catch (err: any) {
      toast.error(err?.response?.data?.error || "Failed to remove teacher");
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
    setInitialTeacherId("");
    setSlots([{ dayOfWeek: 1, startTime: "10:00", endTime: "11:00", room: "" }]);
    setShowAddModal(true);
  };

  const openEditModal = (s: Subject, course: string) => {
    const loadedSlots: SlotDraft[] = (s.schedule && s.schedule.length > 0)
      ? s.schedule.map((slot) => ({
          dayOfWeek: Number(slot.dayOfWeek),
          startTime: normalizeTimeForInput(slot.startTime, "10:00"),
          endTime: normalizeTimeForInput(slot.endTime, "11:00"),
          room: slot.room || "",
        }))
      : [{ dayOfWeek: 1, startTime: "10:00", endTime: "11:00", room: "" }];

    setEditingSubject({
      classId: s.id,
      subjectName: s.subject,
      courseName: course,
      currentTeacherId: s.teacherId,
      slots: loadedSlots,
    });
    setSelectedTeacherId(s.teacherId || "");
    setEditSlots(loadedSlots);
  };

  return (
    <DashboardLayout>
      <div className="space-y-6 max-w-6xl mx-auto pb-12">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 rounded-2xl p-6 text-white shadow-lg flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
        >
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-white/20 backdrop-blur rounded-xl flex items-center justify-center flex-shrink-0">
              <GraduationCap className="w-7 h-7 text-white" />
            </div>
            <div>
              <h2 className="text-2xl font-bold">Courses & Subjects</h2>
              <p className="text-blue-100 text-sm mt-0.5">
                Add courses, subjects, assign distinct teachers, and configure multi-day class timings and rooms in one place
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3 flex-shrink-0">
            <button
              onClick={handleSyncOfficialCourses}
              disabled={syncingMca3}
              className="flex items-center justify-center gap-2 px-4 py-2.5 bg-white/20 hover:bg-white/30 text-white font-semibold rounded-xl backdrop-blur transition text-sm disabled:opacity-50"
              title="Synchronize official course timetables and subjects to the database"
            >
              <RefreshCw className={`w-4 h-4 ${syncingMca3 ? "animate-spin" : ""}`} />
              <span>{syncingMca3 ? "Syncing..." : "Sync Timetables"}</span>
            </button>
            <button
              onClick={() => {
                setCourseName("");
                setIsNewCourse(true);
                setInitialTeacherId("");
                setSlots([{ dayOfWeek: 1, startTime: "10:00", endTime: "11:00", room: "" }]);
                setShowAddModal(true);
              }}
              className="flex items-center justify-center gap-2 px-5 py-2.5 bg-white text-blue-700 hover:bg-blue-50 font-semibold rounded-xl shadow transition text-sm flex-shrink-0"
            >
              <Plus className="w-4 h-4" />
              Add Course / Subject
            </button>
          </div>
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
              Add your first course (e.g. MCA / MIT) and subjects with assigned teachers, days of week, and time slots.
            </p>
            <button
              onClick={() => {
                setCourseName("");
                setIsNewCourse(true);
                setInitialTeacherId("");
                setSlots([{ dayOfWeek: 1, startTime: "10:00", endTime: "11:00", room: "" }]);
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
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              openRenameModal(course.courseName);
                            }}
                            title="Rename Course"
                            className="text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 p-1 rounded-md transition hover:bg-gray-100 dark:hover:bg-slate-800"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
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

                    <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0 flex-wrap justify-end">
                      {/* Allot Schedule Timings Button */}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleAllotTimings(course.courseName);
                        }}
                        disabled={allottingCourseName === course.courseName}
                        title="Allot Official Timetable Timings to All Subjects"
                        className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:hover:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 rounded-lg text-xs font-semibold transition disabled:opacity-50"
                      >
                        {allottingCourseName === course.courseName ? (
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Clock className="w-3.5 h-3.5" />
                        )}
                        <span className="hidden sm:inline">Allot Timings</span>
                      </button>

                      {/* Rename Course Option */}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          openRenameModal(course.courseName);
                        }}
                        title="Rename Course"
                        className="flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 bg-gray-100 hover:bg-gray-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-gray-700 dark:text-gray-300 rounded-lg text-xs font-semibold transition"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                        <span className="hidden md:inline">Rename</span>
                      </button>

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
                              <div className="space-y-2">
                                <div className="flex items-start justify-between gap-2">
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <h4 className="font-bold text-gray-900 dark:text-white text-sm truncate">
                                        {s.subject}
                                      </h4>
                                      {(s.subject.toLowerCase().includes("lab") ||
                                        s.schedule?.some((slot) => slot.room?.toLowerCase().includes("lab"))) && (
                                        <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-emerald-600 text-white tracking-wider shadow-xs">
                                          LAB
                                        </span>
                                      )}
                                    </div>
                                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                                      Semester {s.semester} • Section {s.section}
                                    </p>
                                  </div>
                                  <div className="flex items-center gap-1">
                                    <button
                                      onClick={() => openEditModal(s, course.courseName)}
                                      title="Edit Schedule & Teacher"
                                      className="text-gray-400 hover:text-blue-600 p-1 rounded transition"
                                    >
                                      <Edit className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      onClick={() => handleDeleteSubject(s.id, s.subject)}
                                      title="Delete Subject"
                                      className="text-gray-400 hover:text-red-600 p-1 rounded transition"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>

                                {/* Class Timings & Days preview */}
                                <div className="bg-gray-50 dark:bg-slate-800/60 p-2.5 rounded-lg border border-gray-100 dark:border-gray-800/80 space-y-1.5">
                                  <div className="flex items-center justify-between">
                                    <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500 flex items-center gap-1">
                                      <Calendar className="w-3 h-3 text-blue-500" />
                                      Class Timing & Days
                                    </span>
                                    <span className="text-[11px] font-semibold text-blue-600 dark:text-blue-400">
                                      {s.schedule?.length || 0} slot(s)
                                    </span>
                                  </div>
                                  {s.schedule && s.schedule.length > 0 ? (
                                    <div className="space-y-1">
                                      {s.schedule.map((slot, sidx) => {
                                        const isSlotLab = slot.room?.toLowerCase().includes("lab");
                                        return (
                                          <div
                                            key={sidx}
                                            className={`text-[11px] flex items-center justify-between rounded px-1.5 py-0.5 ${
                                              isSlotLab
                                                ? "bg-emerald-50/80 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200 font-medium"
                                                : "text-gray-700 dark:text-gray-300"
                                            }`}
                                          >
                                            <span className="font-medium">
                                              <span
                                                className={`font-bold ${
                                                  isSlotLab
                                                    ? "text-emerald-700 dark:text-emerald-400"
                                                    : "text-blue-600 dark:text-blue-400"
                                                }`}
                                              >
                                                {DAYS_SHORT[slot.dayOfWeek] || `Day ${slot.dayOfWeek}`}:
                                              </span>{" "}
                                              {formatTimeOnly(slot.startTime)} - {formatTimeOnly(slot.endTime)}
                                            </span>
                                            {slot.room && (
                                              <span
                                                className={`inline-flex items-center gap-0.5 text-[10px] ${
                                                  isSlotLab
                                                    ? "text-emerald-700 dark:text-emerald-400 font-bold"
                                                    : "text-gray-500"
                                                }`}
                                              >
                                                <MapPin className="w-2.5 h-2.5" />
                                                {slot.room}
                                              </span>
                                            )}
                                          </div>
                                        );
                                      })}
                                    </div>
                                  ) : (
                                    <p className="text-[11px] text-gray-400 italic">No schedule set</p>
                                  )}
                                </div>
                              </div>

                              {/* Teacher Info & Assign/Change Action */}
                              <div className="pt-2.5 border-t border-gray-100 dark:border-gray-800 space-y-2">
                                <div className="flex items-center justify-between text-xs">
                                  <span className="text-gray-500">Teacher:</span>
                                  {s.isAssigned ? (
                                    <div className="flex items-center gap-1.5">
                                      <span className="font-semibold text-gray-800 dark:text-gray-200 flex items-center gap-1">
                                        <UserCheck className="w-3.5 h-3.5 text-green-600" />
                                        {s.teacher}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => handleUnassignTeacher(s.id, s.subject, s.teacher)}
                                        title={`Remove ${s.teacher} from ${s.subject}`}
                                        className="text-[10px] text-red-500 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300 font-bold hover:underline"
                                      >
                                        (Remove)
                                      </button>
                                    </div>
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
                                    onClick={() => openEditModal(s, course.courseName)}
                                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                                      s.isAssigned
                                        ? "bg-gray-100 hover:bg-gray-200 text-gray-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-gray-300"
                                        : "bg-blue-600 hover:bg-blue-700 text-white"
                                    }`}
                                  >
                                    Edit Schedule / Teacher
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

        {/* Add Course/Subject Modal (WITH TEACHER & MULTIPLE TIMINGS/DAYS) */}
        <AnimatePresence>
          {showAddModal && (
            <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 overflow-y-auto">
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="bg-white dark:bg-slate-900 rounded-2xl max-w-lg w-full p-6 space-y-5 shadow-2xl border border-gray-200 dark:border-gray-800 my-8"
              >
                <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-gray-800">
                  <div className="flex items-center gap-2.5">
                    <BookOpen className="w-6 h-6 text-blue-600" />
                    <div>
                      <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                        {isNewCourse ? "Add Course & Subject" : `Add Subject to ${courseName}`}
                      </h3>
                      <p className="text-xs text-gray-500">
                        Configure course, subject, teacher, and class timings for each day
                      </p>
                    </div>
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
                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1">
                      Course Name (Program) *
                    </label>
                    <input
                      type="text"
                      value={courseName}
                      onChange={(e) => setCourseName(e.target.value)}
                      placeholder="e.g. MCA / MIT, M.Tech, BCA"
                      required
                      className="w-full px-4 py-2.5 border border-gray-300 dark:border-gray-600 rounded-xl dark:bg-slate-800 dark:text-white focus:ring-2 focus:ring-blue-500 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1">
                      Subject Name *
                    </label>
                    <input
                      type="text"
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      placeholder="e.g. DBMS, Operating Systems, Computer Networks"
                      required
                      className="w-full px-4 py-2.5 border border-gray-300 dark:border-gray-600 rounded-xl dark:bg-slate-800 dark:text-white focus:ring-2 focus:ring-blue-500 text-sm"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1">
                        Semester *
                      </label>
                      <input
                        type="number"
                        min="1"
                        max="8"
                        value={semester}
                        onChange={(e) => setSemester(Number(e.target.value))}
                        className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-xl dark:bg-slate-800 dark:text-white focus:ring-2 focus:ring-blue-500 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1">
                        Section
                      </label>
                      <input
                        type="text"
                        value={section}
                        onChange={(e) => setSection(e.target.value)}
                        placeholder="A"
                        className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-xl dark:bg-slate-800 dark:text-white focus:ring-2 focus:ring-blue-500 text-sm"
                      />
                    </div>
                  </div>

                  {/* Assign Teacher for this Subject */}
                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1">
                      Assigned Teacher for this Subject
                    </label>
                    <select
                      value={initialTeacherId}
                      onChange={(e) => setInitialTeacherId(e.target.value)}
                      className="w-full px-4 py-2.5 border border-gray-300 dark:border-gray-600 rounded-xl dark:bg-slate-800 dark:text-white focus:ring-2 focus:ring-blue-500 text-sm"
                    >
                      <option value="">-- Choose Teacher (or assign later) --</option>
                      {teachers.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.firstName} {t.lastName} ({t.email})
                        </option>
                      ))}
                    </select>
                    <p className="text-[11px] text-gray-500 mt-1">
                      Each subject can have a different assigned professor.
                    </p>
                  </div>

                  {/* Multiple Class Timing Slots per Day */}
                  <div className="space-y-2 pt-2 border-t border-gray-100 dark:border-gray-800">
                    <div className="flex items-center justify-between">
                      <div>
                        <label className="text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-blue-600" />
                          Class Schedule & Days (Timings)
                        </label>
                        <p className="text-[11px] text-gray-500">
                          Add multiple days and times held for this subject
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleAddSlot}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-blue-600 bg-blue-50 hover:bg-blue-100 dark:bg-blue-900/30 dark:hover:bg-blue-900/50 rounded-lg transition"
                      >
                        <Plus className="w-3 h-3" />
                        Add Timing
                      </button>
                    </div>

                    <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                      {slots.map((slot, index) => (
                        <div
                          key={index}
                          className="p-3 bg-gray-50 dark:bg-slate-800/70 border border-gray-200 dark:border-gray-700 rounded-xl space-y-2"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-blue-600 dark:text-blue-400">
                              Schedule #{index + 1}
                            </span>
                            {slots.length > 1 && (
                              <button
                                type="button"
                                onClick={() => handleRemoveSlot(index)}
                                className="text-xs text-red-500 hover:text-red-700 font-medium"
                              >
                                Remove
                              </button>
                            )}
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                            {/* Day select */}
                            <div className="col-span-2 sm:col-span-1">
                              <label className="block text-[10px] text-gray-500 mb-0.5">Day</label>
                              <select
                                value={slot.dayOfWeek}
                                onChange={(e) =>
                                  handleSlotChange(index, "dayOfWeek", Number(e.target.value))
                                }
                                className="w-full px-2 py-1.5 border border-gray-300 dark:border-gray-600 rounded-lg dark:bg-slate-800 dark:text-white"
                              >
                                {["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"].map(
                                  (day, dIdx) => (
                                    <option key={day} value={dIdx}>
                                      {day.slice(0, 3)}
                                    </option>
                                  )
                                )}
                              </select>
                            </div>

                            {/* Start Time */}
                            <div>
                              <label className="block text-[10px] text-gray-500 mb-0.5">Start</label>
                              <input
                                type="time"
                                value={slot.startTime}
                                onChange={(e) => handleSlotChange(index, "startTime", e.target.value)}
                                className="w-full px-2 py-1.5 border border-gray-300 dark:border-gray-600 rounded-lg dark:bg-slate-800 dark:text-white"
                                required
                              />
                            </div>

                            {/* End Time */}
                            <div>
                              <label className="block text-[10px] text-gray-500 mb-0.5">End</label>
                              <input
                                type="time"
                                value={slot.endTime}
                                onChange={(e) => handleSlotChange(index, "endTime", e.target.value)}
                                className="w-full px-2 py-1.5 border border-gray-300 dark:border-gray-600 rounded-lg dark:bg-slate-800 dark:text-white"
                                required
                              />
                            </div>

                            {/* Room */}
                            <div>
                              <label className="block text-[10px] text-gray-500 mb-0.5">Room</label>
                              <input
                                type="text"
                                placeholder="e.g. Lab 2"
                                value={slot.room}
                                onChange={(e) => handleSlotChange(index, "room", e.target.value)}
                                className="w-full px-2 py-1.5 border border-gray-300 dark:border-gray-600 rounded-lg dark:bg-slate-800 dark:text-white"
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="pt-3 flex gap-3">
                    <button
                      type="button"
                      onClick={() => setShowAddModal(false)}
                      className="flex-1 py-2.5 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-xl font-medium text-sm"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-semibold flex items-center justify-center gap-2 disabled:opacity-50 text-sm shadow-md"
                    >
                      {submitting ? (
                        <>
                          <Loader className="w-4 h-4 animate-spin" />
                          <span>Saving...</span>
                        </>
                      ) : (
                        <span>Save Course & Subject</span>
                      )}
                    </button>
                  </div>
                </form>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Edit Subject: Assign Teacher & Update Multiple Timings/Days Modal */}
        <AnimatePresence>
          {editingSubject && (
            <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 overflow-y-auto">
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="bg-white dark:bg-slate-900 rounded-2xl max-w-lg w-full p-6 space-y-5 shadow-2xl border border-gray-200 dark:border-gray-800 my-8"
              >
                <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-gray-800">
                  <div>
                    <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                      Edit Subject Schedule & Teacher
                    </h3>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                      {editingSubject.courseName} • <strong className="text-blue-600">{editingSubject.subjectName}</strong>
                    </p>
                  </div>
                  <button
                    onClick={() => setEditingSubject(null)}
                    className="text-gray-400 hover:text-gray-600 text-lg font-bold"
                  >
                    ×
                  </button>
                </div>

                <form onSubmit={handleSaveEditSubject} className="space-y-4">
                  {/* Select Teacher */}
                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1.5">
                      Assigned Teacher for this Subject
                    </label>
                    <select
                      value={selectedTeacherId}
                      onChange={(e) => setSelectedTeacherId(e.target.value)}
                      className="w-full px-4 py-2.5 border border-gray-300 dark:border-gray-600 rounded-xl dark:bg-slate-800 dark:text-white focus:ring-2 focus:ring-blue-500 text-sm"
                    >
                      <option value="">-- No Teacher Assigned (Unassign/Remove) --</option>
                      {teachers.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.firstName} {t.lastName} ({t.email})
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Multiple Day & Timing Slots */}
                  <div className="space-y-2 pt-2 border-t border-gray-100 dark:border-gray-800">
                    <div className="flex items-center justify-between">
                      <div>
                        <label className="text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-blue-600" />
                          Class Timings & Days
                        </label>
                        <p className="text-[11px] text-gray-500">
                          Set days of the week, start/end hours, and room number
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleAddEditSlot}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-blue-600 bg-blue-50 hover:bg-blue-100 dark:bg-blue-900/30 dark:hover:bg-blue-900/50 rounded-lg transition"
                      >
                        <Plus className="w-3 h-3" />
                        Add Timing
                      </button>
                    </div>

                    <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                      {editSlots.map((slot, index) => (
                        <div
                          key={index}
                          className="p-3 bg-gray-50 dark:bg-slate-800/70 border border-gray-200 dark:border-gray-700 rounded-xl space-y-2"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-blue-600 dark:text-blue-400">
                              Schedule #{index + 1}
                            </span>
                            {editSlots.length > 1 && (
                              <button
                                type="button"
                                onClick={() => handleRemoveEditSlot(index)}
                                className="text-xs text-red-500 hover:text-red-700 font-medium"
                              >
                                Remove
                              </button>
                            )}
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                            {/* Day select */}
                            <div className="col-span-2 sm:col-span-1">
                              <label className="block text-[10px] text-gray-500 mb-0.5">Day</label>
                              <select
                                value={slot.dayOfWeek}
                                onChange={(e) =>
                                  handleEditSlotChange(index, "dayOfWeek", Number(e.target.value))
                                }
                                className="w-full px-2 py-1.5 border border-gray-300 dark:border-gray-600 rounded-lg dark:bg-slate-800 dark:text-white"
                              >
                                {["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"].map(
                                  (day, dIdx) => (
                                    <option key={day} value={dIdx}>
                                      {day.slice(0, 3)}
                                    </option>
                                  )
                                )}
                              </select>
                            </div>

                            {/* Start Time */}
                            <div>
                              <label className="block text-[10px] text-gray-500 mb-0.5">Start</label>
                              <input
                                type="time"
                                value={slot.startTime}
                                onChange={(e) => handleEditSlotChange(index, "startTime", e.target.value)}
                                className="w-full px-2 py-1.5 border border-gray-300 dark:border-gray-600 rounded-lg dark:bg-slate-800 dark:text-white"
                                required
                              />
                            </div>

                            {/* End Time */}
                            <div>
                              <label className="block text-[10px] text-gray-500 mb-0.5">End</label>
                              <input
                                type="time"
                                value={slot.endTime}
                                onChange={(e) => handleEditSlotChange(index, "endTime", e.target.value)}
                                className="w-full px-2 py-1.5 border border-gray-300 dark:border-gray-600 rounded-lg dark:bg-slate-800 dark:text-white"
                                required
                              />
                            </div>

                            {/* Room */}
                            <div>
                              <label className="block text-[10px] text-gray-500 mb-0.5">Room</label>
                              <input
                                type="text"
                                placeholder="e.g. Lab 2"
                                value={slot.room}
                                onChange={(e) => handleEditSlotChange(index, "room", e.target.value)}
                                className="w-full px-2 py-1.5 border border-gray-300 dark:border-gray-600 rounded-lg dark:bg-slate-800 dark:text-white"
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="pt-2 flex gap-3">
                    <button
                      type="button"
                      onClick={() => setEditingSubject(null)}
                      className="flex-1 py-2.5 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-xl font-medium text-sm"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-semibold flex items-center justify-center gap-2 disabled:opacity-50 text-sm shadow-md"
                    >
                      {submitting ? (
                        <>
                          <Loader className="w-4 h-4 animate-spin" />
                          <span>Saving...</span>
                        </>
                      ) : (
                        <span>Save Changes</span>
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

        {/* Rename Course Modal */}
        <AnimatePresence>
          {renamingCourse && (
            <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full shadow-2xl border border-gray-100 dark:border-gray-800 overflow-hidden"
              >
                <div className="px-6 py-5 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-blue-100 dark:bg-blue-900/40 flex items-center justify-center text-blue-600 dark:text-blue-400">
                      <Edit2 className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-gray-900 dark:text-white">Rename Course</h3>
                      <p className="text-xs text-gray-500">Update course name across all classes & subjects</p>
                    </div>
                  </div>
                  <button
                    onClick={() => setRenamingCourse(null)}
                    className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <form onSubmit={handleRenameCourse} className="p-6 space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1.5">
                      Current Name
                    </label>
                    <p className="px-3.5 py-2.5 bg-gray-100 dark:bg-slate-800 rounded-xl text-sm font-semibold text-gray-700 dark:text-gray-300">
                      {renamingCourse}
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1.5">
                      New Course Name <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={newCourseNameInput}
                      onChange={(e) => setNewCourseNameInput(e.target.value)}
                      placeholder="e.g. MCA, MCA 3rd Sem, MIT 3rd Sem"
                      required
                      autoFocus
                      className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-slate-800 border border-gray-300 dark:border-gray-700 rounded-xl text-sm font-medium text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none"
                    />
                  </div>

                  <div className="flex items-center justify-end gap-3 pt-3">
                    <button
                      type="button"
                      onClick={() => setRenamingCourse(null)}
                      className="px-4 py-2.5 text-xs font-semibold text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-xl transition"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={renamingLoading || !newCourseNameInput.trim()}
                      className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold shadow-md shadow-blue-500/20 transition"
                    >
                      {renamingLoading ? (
                        <>
                          <RefreshCw className="w-4 h-4 animate-spin" />
                          <span>Saving...</span>
                        </>
                      ) : (
                        <>
                          <Check className="w-4 h-4" />
                          <span>Save Changes</span>
                        </>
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
