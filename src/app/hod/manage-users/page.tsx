"use client";

import { useState, useEffect, useMemo, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import DashboardLayout from "@/components/layout/dashboard-layout";
import { motion, AnimatePresence } from "framer-motion";
import {
  Users,
  Edit3,
  Trash2,
  X,
  Check,
  Search,
  BookOpen,
  GraduationCap,
  CheckSquare,
  Square,
  Lock,
  Eye,
  EyeOff,
  PlusCircle,
  AlertCircle,
  QrCode,
  Copy,
  ExternalLink,
  CheckCircle2,
  Clock,
  Sparkles,
  ShieldCheck,
  UserCheck,
  ArrowRightLeft,
  RefreshCw,
  Calendar,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import axios from "axios";
import toast from "react-hot-toast";

interface EnrolledClass {
  id: string;
  name: string;
  subject: string;
  section: string;
  department: string;
  semester: number;
}

interface User {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  department: string;
  subject?: string | null;
  semester?: number | null;
  role: string;
  registrationNumber?: string | null;
  phone?: string | null;
  studentClasses?: { class: EnrolledClass }[];
  teacherClasses?: EnrolledClass[];
  createdAt?: string;
}

interface PendingStudent {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  registrationNumber?: string | null;
  department: string;
  semester?: number | null;
  phone?: string | null;
  subject?: string | null; // Requested course
  createdAt: string;
}

interface AvailableClass {
  id: string;
  name: string;
  subject: string;
  section: string;
  department: string;
  semester: number;
}

function ManageUsersContent() {
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab");

  const [users, setUsers] = useState<User[]>([]);
  const [pendingStudents, setPendingStudents] = useState<PendingStudent[]>([]);
  const [availableClasses, setAvailableClasses] = useState<AvailableClass[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingPending, setLoadingPending] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [courseFilter, setCourseFilter] = useState<string>(() => searchParams.get("course") || "ALL");
  const [semesterFilter, setSemesterFilter] = useState<string>(
    () => searchParams.get("sem") || searchParams.get("semester") || "ALL"
  );
  const [currentTab, setCurrentTab] = useState<"ACTIVE" | "PENDING">("ACTIVE");

  // Registration QR Modal State
  const [showQrModal, setShowQrModal] = useState(false);
  const [qrSelectedCourse, setQrSelectedCourse] = useState("");
  const [originUrl, setOriginUrl] = useState("");

  // Edit Modal State
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [editForm, setEditForm] = useState<{
    firstName: string;
    lastName: string;
    email: string;
    department: string;
    subject: string;
    semester: number | string;
    role: string;
    registrationNumber: string;
    phone: string;
    password: string;
    assignedClassIds: string[];
  }>({
    firstName: "",
    lastName: "",
    email: "",
    department: "",
    subject: "",
    semester: "",
    role: "STUDENT",
    registrationNumber: "",
    phone: "",
    password: "",
    assignedClassIds: [],
  });

  const [saving, setSaving] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const [approvingAll, setApprovingAll] = useState(false);

  // Transfer Course Modal State
  const [transferStudent, setTransferStudent] = useState<User | null>(null);
  const [transferTargetCourse, setTransferTargetCourse] = useState("");
  const [transferTargetSemester, setTransferTargetSemester] = useState<number | string>(1);
  const [transferSelectedClassIds, setTransferSelectedClassIds] = useState<string[]>([]);
  const [transferring, setTransferring] = useState(false);

  useEffect(() => {
    if (tabParam === "pending") {
      setCurrentTab("PENDING");
    } else if (tabParam === "qr") {
      setShowQrModal(true);
    }
  }, [tabParam]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setOriginUrl(window.location.origin);
    }
    fetchUsers();
    fetchPendingStudents();
    fetchClasses();
  }, [roleFilter]);

  const fetchUsers = async () => {
    try {
      setLoading(true);
      const url = roleFilter === "ALL" ? "/api/users" : `/api/users?role=${roleFilter}`;
      const res = await axios.get(url);
      setUsers(res.data);
    } catch (error) {
      console.error("Failed to load users:", error);
      toast.error("Failed to fetch users");
    } finally {
      setLoading(false);
    }
  };

  const fetchPendingStudents = async () => {
    try {
      setLoadingPending(true);
      const res = await axios.get("/api/users/pending");
      setPendingStudents(res.data);
    } catch (error) {
      console.error("Failed to load pending students:", error);
    } finally {
      setLoadingPending(false);
    }
  };

  const fetchClasses = async () => {
    try {
      const res = await axios.get("/api/classes?all=true");
      setAvailableClasses(res.data);
    } catch (error) {
      console.error("Failed to fetch available classes:", error);
    }
  };

  // Group available classes by course name
  const coursesMap = useMemo(() => {
    const map = new Map<string, AvailableClass[]>();
    availableClasses.forEach((cls) => {
      // Exclude rogue / deleted "MCA 3rd Sem" duplicate course name
      if (cls.name === "MCA 3rd Sem") return;
      const list = map.get(cls.name) || [];
      list.push(cls);
      map.set(cls.name, list);
    });
    return map;
  }, [availableClasses]);

  const courseNames = useMemo(
    () => Array.from(coursesMap.keys()).filter((cn) => cn !== "MCA 3rd Sem"),
    [coursesMap]
  );

  // Construct registration link for QR
  const registrationLink = useMemo(() => {
    const base = `${originUrl || ""}/register/student`;
    if (qrSelectedCourse) {
      return `${base}?course=${encodeURIComponent(qrSelectedCourse)}`;
    }
    return base;
  }, [originUrl, qrSelectedCourse]);

  const handleCopyLink = () => {
    navigator.clipboard.writeText(registrationLink);
    toast.success("Registration link copied to clipboard!");
  };

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Are you sure you want to permanently delete/reject ${name}?`)) return;

    try {
      await axios.delete(`/api/users/${id}`);
      toast.success("User deleted successfully");
      setUsers((prev) => prev.filter((u) => u.id !== id));
      setPendingStudents((prev) => prev.filter((u) => u.id !== id));
    } catch (error: any) {
      toast.error(error.response?.data?.error || "Failed to delete user");
    }
  };

  const handleApproveStudent = async (student: PendingStudent) => {
    try {
      setApprovingId(student.id);
      const res = await axios.post(`/api/users/${student.id}/approve`, {
        courseName: student.subject,
      });

      toast.success(
        res.data?.message || `Accepted! ${student.firstName} ${student.lastName} is now active and enrolled in all subjects.`
      );

      setPendingStudents((prev) => prev.filter((p) => p.id !== student.id));
      fetchUsers();
    } catch (error: any) {
      console.error("Approve student error:", error);
      toast.error(error.response?.data?.error || "Failed to accept student");
    } finally {
      setApprovingId(null);
    }
  };

  const handleApproveAll = async () => {
    if (pendingStudents.length === 0) return;
    if (!confirm(`Are you sure you want to accept and enroll all ${pendingStudents.length} pending students?`)) return;

    try {
      setApprovingAll(true);
      const res = await axios.post("/api/users/approve-all");
      toast.success(res.data.message || `Accepted all ${res.data.approvedCount} students!`);
      setPendingStudents([]);
      fetchUsers();
    } catch (err: any) {
      toast.error(err.response?.data?.error || "Failed to accept all students");
    } finally {
      setApprovingAll(false);
    }
  };

  const getTransferAllowedSemesters = (courseName: string): number[] => {
    const upper = (courseName || "").toUpperCase();
    if (upper.includes("FYUGP")) return [1, 2, 3, 4, 5, 6, 7, 8];
    if (upper.includes("MCA / MIT") || upper.includes("MCA/MIT")) return [1];
    if (upper.includes("MCA") || upper.includes("MIT")) return [1, 2, 3, 4];
    const existing = coursesMap.get(courseName) || [];
    const sems = Array.from(new Set(existing.map((c) => c.semester))).sort((a, b) => a - b);
    return sems.length > 0 ? sems : [1, 2, 3, 4];
  };

  useEffect(() => {
    if (transferTargetCourse) {
      const semNum = Number(transferTargetSemester) || 1;
      const semClasses = (coursesMap.get(transferTargetCourse) || []).filter(
        (c) => c.semester === semNum
      );
      setTransferSelectedClassIds(semClasses.map((c) => c.id));
    } else {
      setTransferSelectedClassIds([]);
    }
  }, [transferTargetCourse, transferTargetSemester, coursesMap]);

  const openTransferModal = (student: User) => {
    setTransferStudent(student);
    const currentCourse =
      student.studentClasses?.[0]?.class.name || student.subject || "";
    const firstOther =
      courseNames.find((cn) => cn !== currentCourse) || courseNames[0] || "";
    setTransferTargetCourse(firstOther);
    const initialSem = student.semester || 1;
    const allowed = getTransferAllowedSemesters(firstOther);
    setTransferTargetSemester(allowed.includes(initialSem) ? initialSem : allowed[0] || 1);
  };

  const handleTransferCourseChange = (newCourse: string) => {
    setTransferTargetCourse(newCourse);
    const allowed = getTransferAllowedSemesters(newCourse);
    const currentSem = Number(transferTargetSemester) || 1;
    if (!allowed.includes(currentSem)) {
      setTransferTargetSemester(allowed[0] || 1);
    }
  };

  const handleConfirmTransfer = async () => {
    if (!transferStudent) return;
    if (!transferTargetCourse) {
      toast.error("Please select a target course to transfer into");
      return;
    }

    const semNum = Number(transferTargetSemester) || 1;
    const semClasses = (coursesMap.get(transferTargetCourse) || []).filter(
      (c) => c.semester === semNum
    );

    if (semClasses.length === 0) {
      toast.error(`No subjects configured for ${transferTargetCourse} Semester ${semNum}. Cannot transfer into an empty semester.`);
      return;
    }

    if (transferSelectedClassIds.length === 0) {
      toast.error("Please select at least one subject to allot");
      return;
    }

    try {
      setTransferring(true);
      const res = await axios.post(`/api/users/${transferStudent.id}/transfer-course`, {
        newCourseName: transferTargetCourse,
        semester: semNum,
        classIds: transferSelectedClassIds,
      });

      toast.success(res.data.message || "Course transferred successfully!");

      if (res.data.user) {
        setUsers((prev) =>
          prev.map((u) => (u.id === transferStudent.id ? { ...u, ...res.data.user } : u))
        );
      } else {
        fetchUsers();
      }

      setTransferStudent(null);
    } catch (error: any) {
      const msg = error.response?.data?.error || "Failed to transfer student course";
      toast.error(msg);
    } finally {
      setTransferring(false);
    }
  };

  const openEditModal = (user: User) => {
    setEditingUser(user);
    const existingClassIds =
      user.role === "TEACHER"
        ? (user.teacherClasses?.map((tc) => tc.id) || [])
        : (user.studentClasses?.map((sc) => sc.class.id) || []);

    setEditForm({
      firstName: user.firstName || "",
      lastName: user.lastName || "",
      email: user.email || "",
      department: user.department || "",
      subject: user.subject || "",
      semester: user.semester || "",
      role: user.role || "STUDENT",
      registrationNumber: user.registrationNumber || "",
      phone: user.phone || "",
      password: "",
      assignedClassIds: existingClassIds,
    });
    setShowPassword(false);
  };

  const handleRemoveTeacherClass = async (teacher: User, classId: string, subjectName: string) => {
    if (
      !confirm(
        `Are you sure you want to remove the allotted subject "${subjectName}" from ${teacher.firstName} ${teacher.lastName}?`
      )
    ) {
      return;
    }

    try {
      await axios.post("/api/teachers/unassign", { classId, teacherId: teacher.id });
      toast.success(`Removed "${subjectName}" from ${teacher.firstName} ${teacher.lastName}`);

      // Optimistically update local state
      setUsers((prev) =>
        prev.map((u) => {
          if (u.id === teacher.id) {
            return {
              ...u,
              teacherClasses: (u.teacherClasses || []).filter((tc) => tc.id !== classId),
            };
          }
          return u;
        })
      );
      fetchUsers();
    } catch (err: any) {
      toast.error(err?.response?.data?.error || "Failed to remove subject from teacher");
    }
  };

  const closeEditModal = () => {
    setEditingUser(null);
  };

  const handleToggleClass = (classId: string) => {
    setEditForm((prev) => {
      const exists = prev.assignedClassIds.includes(classId);
      return {
        ...prev,
        assignedClassIds: exists
          ? prev.assignedClassIds.filter((id) => id !== classId)
          : [...prev.assignedClassIds, classId],
      };
    });
  };

  const handleApplyCoursePreset = (courseName: string) => {
    if (!courseName) return;

    const semNum = Number(editForm.semester) || 1;
    const allCourseClasses = coursesMap.get(courseName) || [];
    const courseClasses = allCourseClasses.filter((c) => c.semester === semNum);
    const courseClassIds = (courseClasses.length > 0 ? courseClasses : allCourseClasses).map((c) => c.id);

    setEditForm((prev) => {
      const merged = Array.from(new Set([...prev.assignedClassIds, ...courseClassIds]));
      return {
        ...prev,
        assignedClassIds: merged,
      };
    });
    toast.success(`Added ${courseClassIds.length} subjects from "${courseName}" (Sem ${semNum})`);
  };

  const handleRemoveAllCourseClasses = (courseName: string) => {
    const courseClasses = coursesMap.get(courseName) || [];
    const courseClassIds = new Set(courseClasses.map((c) => c.id));

    setEditForm((prev) => ({
      ...prev,
      assignedClassIds: prev.assignedClassIds.filter((id) => !courseClassIds.has(id)),
    }));
    toast.success(`Removed subjects of "${courseName}"`);
  };

  const handleSaveEdit = async () => {
    if (!editingUser) return;
    if (!editForm.firstName.trim() || !editForm.lastName.trim()) {
      toast.error("First and last name are required");
      return;
    }
    if (!editForm.email.trim()) {
      toast.error("Email is required");
      return;
    }

    try {
      setSaving(true);
      const payload: any = {
        firstName: editForm.firstName.trim(),
        lastName: editForm.lastName.trim(),
        email: editForm.email.trim(),
        department: editForm.department.trim(),
        role: editForm.role,
        registrationNumber: editForm.registrationNumber.trim() || null,
        phone: editForm.phone.trim() || null,
        subject: editForm.subject.trim() || null,
        semester: editForm.semester ? Number(editForm.semester) : null,
      };

      if (editForm.password.trim()) {
        payload.password = editForm.password.trim();
      }

      if (editForm.role === "STUDENT" || editForm.role === "TEACHER") {
        payload.assignedClassIds = editForm.assignedClassIds;
      }

      const res = await axios.put(`/api/users/${editingUser.id}`, payload);

      // If user was pending, approve them too!
      const isPending = pendingStudents.some((p) => p.id === editingUser.id);
      if (isPending) {
        await axios.post(`/api/users/${editingUser.id}/approve`, {
          courseName: editForm.subject,
        });
        setPendingStudents((prev) => prev.filter((p) => p.id !== editingUser.id));
      }

      toast.success("User details and class allotments saved successfully!");
      setUsers((prev) => prev.map((u) => (u.id === editingUser.id ? res.data : u)));
      fetchUsers();
      closeEditModal();
    } catch (error: any) {
      console.error("Save user error:", error);
      toast.error(error.response?.data?.error || "Failed to update user");
    } finally {
      setSaving(false);
    }
  };

  // Helper to get canonical course name from a user
  const getUserCanonicalCourse = (u: User | PendingStudent | { subject?: string | null; name?: string }): string => {
    const raw = (u as any).subject || (u as any).name || "";
    if (raw) {
      const upper = raw.trim().toUpperCase();
      if (upper.includes("FYUGP")) return "FYUGP";
      if (upper.includes("MCA / MIT") || upper.includes("MCA/MIT") || (upper.includes("MCA") && upper.includes("MIT"))) return "MCA / MIT";
      if (upper.includes("MIT")) return "MIT";
      if (upper.includes("MCA")) return "MCA";
      if (upper !== "") return raw.trim();
    }
    if ("studentClasses" in u && u.studentClasses && u.studentClasses.length > 0) {
      for (const sc of u.studentClasses) {
        if (sc.class?.name) {
          const upper = sc.class.name.trim().toUpperCase();
          if (upper.includes("FYUGP")) return "FYUGP";
          if (upper.includes("MCA / MIT") || upper.includes("MCA/MIT") || (upper.includes("MCA") && upper.includes("MIT"))) return "MCA / MIT";
          if (upper.includes("MIT")) return "MIT";
          if (upper.includes("MCA")) return "MCA";
          return sc.class.name.trim();
        }
      }
    }
    if ("teacherClasses" in u && u.teacherClasses && u.teacherClasses.length > 0) {
      for (const tc of u.teacherClasses) {
        if (tc.name) {
          const upper = tc.name.trim().toUpperCase();
          if (upper.includes("FYUGP")) return "FYUGP";
          if (upper.includes("MCA / MIT") || upper.includes("MCA/MIT") || (upper.includes("MCA") && upper.includes("MIT"))) return "MCA / MIT";
          if (upper.includes("MIT")) return "MIT";
          if (upper.includes("MCA")) return "MCA";
          return tc.name.trim();
        }
      }
    }
    return "";
  };

  // Helper to get semester number from a user
  const getUserSemester = (u: User | PendingStudent): number | null => {
    if (u.semester !== undefined && u.semester !== null && Number(u.semester) > 0) {
      return Number(u.semester);
    }
    if ("studentClasses" in u && u.studentClasses && u.studentClasses.length > 0) {
      for (const sc of u.studentClasses) {
        if (sc.class?.semester) return Number(sc.class.semester);
      }
    }
    if ("teacherClasses" in u && u.teacherClasses && u.teacherClasses.length > 0) {
      for (const tc of u.teacherClasses) {
        if (tc.semester) return Number(tc.semester);
      }
    }
    return null;
  };

  // Available Course options (canonical + dynamic)
  const availableCourseOptions = useMemo(() => {
    const list = ["MCA", "MIT", "FYUGP", "MCA / MIT"];
    const set = new Set<string>(list);
    users.forEach((u) => {
      const c = getUserCanonicalCourse(u);
      if (c && c !== "UNKNOWN") set.add(c);
    });
    availableClasses.forEach((c) => {
      if (c.name) {
        const canonical = getUserCanonicalCourse({ subject: c.name } as any);
        if (canonical && canonical !== "UNKNOWN") set.add(canonical);
      }
    });
    return Array.from(set);
  }, [users, availableClasses]);

  // Available Semester options depending on selected course
  const availableSemesterOptions = useMemo(() => {
    if (courseFilter === "MCA" || courseFilter === "MIT") {
      return [1, 2, 3, 4];
    }
    if (courseFilter === "MCA / MIT") {
      return [1];
    }
    if (courseFilter === "FYUGP") {
      return [1, 2, 3, 4, 5, 6, 7, 8];
    }
    return [1, 2, 3, 4, 5, 6, 7, 8];
  }, [courseFilter]);

  const handleCourseFilterChange = (newCourse: string) => {
    setCourseFilter(newCourse);
    if (semesterFilter !== "ALL") {
      const semNum = Number(semesterFilter);
      if (newCourse === "MCA" || newCourse === "MIT") {
        if (semNum > 4) setSemesterFilter("ALL");
      } else if (newCourse === "MCA / MIT") {
        if (semNum > 1) setSemesterFilter("ALL");
      }
    }
  };

  const handleClearAllFilters = () => {
    setSearchTerm("");
    setCourseFilter("ALL");
    setSemesterFilter("ALL");
    setRoleFilter("ALL");
  };

  const hasActiveFilters =
    searchTerm.trim() !== "" ||
    courseFilter !== "ALL" ||
    semesterFilter !== "ALL" ||
    roleFilter !== "ALL";

  // Filtered users considering Search, Role, Course, and Semester
  const filteredUsers = useMemo(() => {
    return users.filter((user) => {
      // 1. Role filter
      if (roleFilter !== "ALL" && user.role !== roleFilter) {
        return false;
      }

      // 2. Course filter
      if (courseFilter !== "ALL") {
        const userCourse = getUserCanonicalCourse(user);
        const matchesUserCourse = userCourse.toUpperCase() === courseFilter.toUpperCase();

        const matchesStudentClass = (user.studentClasses || []).some((sc) => {
          const cName = getUserCanonicalCourse({ subject: sc.class.name } as any);
          return cName.toUpperCase() === courseFilter.toUpperCase();
        });

        const matchesTeacherClass = (user.teacherClasses || []).some((tc) => {
          const cName = getUserCanonicalCourse({ subject: tc.name } as any);
          return cName.toUpperCase() === courseFilter.toUpperCase();
        });

        if (!matchesUserCourse && !matchesStudentClass && !matchesTeacherClass) {
          return false;
        }
      }

      // 3. Semester filter
      if (semesterFilter !== "ALL") {
        const targetSem = Number(semesterFilter);
        const userSem = getUserSemester(user);
        const matchesUserSem = userSem === targetSem;

        const matchesStudentClassSem = (user.studentClasses || []).some(
          (sc) => Number(sc.class.semester) === targetSem
        );

        const matchesTeacherClassSem = (user.teacherClasses || []).some(
          (tc) => Number(tc.semester) === targetSem
        );

        if (!matchesUserSem && !matchesStudentClassSem && !matchesTeacherClassSem) {
          return false;
        }
      }

      // 4. Search query
      if (searchTerm.trim()) {
        const s = searchTerm.toLowerCase();
        const fullName = `${user.firstName} ${user.lastName}`.toLowerCase();
        const email = user.email.toLowerCase();
        const rollNo = (user.registrationNumber || "").toLowerCase();
        const dept = (user.department || "").toLowerCase();
        const userCourse = getUserCanonicalCourse(user).toLowerCase();
        const studentClassesStr = (user.studentClasses || [])
          .map((sc) => `${sc.class.name} ${sc.class.subject} sem ${sc.class.semester}`)
          .join(" ")
          .toLowerCase();
        const teacherClassesStr = (user.teacherClasses || [])
          .map((tc) => `${tc.name} ${tc.subject} sem ${tc.semester}`)
          .join(" ")
          .toLowerCase();

        return (
          fullName.includes(s) ||
          email.includes(s) ||
          rollNo.includes(s) ||
          dept.includes(s) ||
          userCourse.includes(s) ||
          studentClassesStr.includes(s) ||
          teacherClassesStr.includes(s)
        );
      }

      return true;
    });
  }, [users, roleFilter, courseFilter, semesterFilter, searchTerm]);

  // Filtered pending student requests
  const filteredPendingStudents = useMemo(() => {
    return pendingStudents.filter((student) => {
      if (courseFilter !== "ALL") {
        const c = getUserCanonicalCourse(student);
        if (c.toUpperCase() !== courseFilter.toUpperCase()) return false;
      }
      if (semesterFilter !== "ALL") {
        const s = getUserSemester(student) || 1;
        if (s !== Number(semesterFilter)) return false;
      }
      if (searchTerm.trim()) {
        const s = searchTerm.toLowerCase();
        const fullName = `${student.firstName} ${student.lastName}`.toLowerCase();
        const email = student.email.toLowerCase();
        const rollNo = (student.registrationNumber || "").toLowerCase();
        const dept = (student.department || "").toLowerCase();
        const course = (student.subject || "").toLowerCase();
        return (
          fullName.includes(s) ||
          email.includes(s) ||
          rollNo.includes(s) ||
          dept.includes(s) ||
          course.includes(s)
        );
      }
      return true;
    });
  }, [pendingStudents, courseFilter, semesterFilter, searchTerm]);

  const studentCount = users.filter((u) => u.role === "STUDENT").length;
  const teacherCount = users.filter((u) => u.role === "TEACHER").length;

  return (
    <DashboardLayout>
      <div className="space-y-6 max-w-7xl mx-auto pb-12">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-gradient-to-r from-blue-700 via-indigo-600 to-purple-700 rounded-2xl p-6 sm:p-8 text-white shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4"
        >
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-white/20 backdrop-blur-md flex items-center justify-center flex-shrink-0">
              <Users className="w-7 h-7 text-white" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                Manage Users & Enrollment Requests
              </h1>
              <p className="text-blue-100 text-sm sm:text-base mt-1">
                Oversee student registrations, review pending QR submissions, reset passwords, and manage class allotments.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Student Registration QR Button */}
            <button
              onClick={() => setShowQrModal(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-white text-blue-700 hover:bg-blue-50 font-bold rounded-xl shadow-md transition text-xs sm:text-sm"
            >
              <QrCode className="w-4 h-4" />
              <span>Student Registration QR</span>
            </button>

            <div className="bg-white/10 backdrop-blur-md border border-white/20 px-3.5 py-1.5 rounded-xl text-center">
              <span className="text-[10px] uppercase tracking-wider text-blue-200 block font-semibold">
                Students
              </span>
              <span className="text-lg font-bold">{studentCount}</span>
            </div>
            <div className="bg-white/10 backdrop-blur-md border border-white/20 px-3.5 py-1.5 rounded-xl text-center">
              <span className="text-[10px] uppercase tracking-wider text-blue-200 block font-semibold">
                Teachers
              </span>
              <span className="text-lg font-bold">{teacherCount}</span>
            </div>
          </div>
        </motion.div>

        {/* Top Navigation Tabs: Active Users vs Pending Approvals */}
        <div className="flex items-center gap-2 border-b border-gray-200 dark:border-gray-800 pb-2">
          <button
            onClick={() => setCurrentTab("ACTIVE")}
            className={`px-4 py-2 font-bold text-sm rounded-xl transition flex items-center gap-2 ${
              currentTab === "ACTIVE"
                ? "bg-blue-600 text-white shadow-sm"
                : "text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-slate-800"
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            <span>Active Users ({users.length})</span>
          </button>

          <button
            onClick={() => setCurrentTab("PENDING")}
            className={`px-4 py-2 font-bold text-sm rounded-xl transition flex items-center gap-2 relative ${
              currentTab === "PENDING"
                ? "bg-amber-600 text-white shadow-sm"
                : "text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-slate-800"
            }`}
          >
            <Clock className="w-4 h-4" />
            <span>Student Registration Requests</span>
            {pendingStudents.length > 0 && (
              <span
                className={`px-2 py-0.5 rounded-full text-xs font-extrabold ${
                  currentTab === "PENDING"
                    ? "bg-white text-amber-700"
                    : "bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-300 animate-pulse"
                }`}
              >
                {pendingStudents.length}
              </span>
            )}
          </button>
        </div>

        {/* Tab 1: PENDING APPROVALS LIST */}
        {currentTab === "PENDING" && (
          <div className="space-y-4">
            <div className="bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/50 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-bold text-amber-900 dark:text-amber-200 text-sm flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-amber-600" />
                  <span>Student Self-Registrations Awaiting Admin Acceptance</span>
                </h3>
                <p className="text-xs text-amber-700/90 dark:text-amber-400 mt-0.5">
                  Students who scanned the Registration QR code and entered their details. Accept to activate them and enroll them into all course subjects.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                {pendingStudents.length > 0 && (
                  <button
                    onClick={handleApproveAll}
                    disabled={approvingAll}
                    className="px-3.5 py-1.5 text-xs font-bold rounded-xl bg-green-600 hover:bg-green-700 text-white inline-flex items-center gap-1.5 transition shadow-sm disabled:opacity-50"
                  >
                    {approvingAll ? (
                      <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <Check className="w-3.5 h-3.5" />
                    )}
                    <span>Accept & Enroll All ({pendingStudents.length})</span>
                  </button>
                )}

                <button
                  onClick={() => setShowQrModal(true)}
                  className="px-3.5 py-1.5 text-xs font-bold rounded-xl bg-amber-600 hover:bg-amber-700 text-white inline-flex items-center gap-1.5 transition"
                >
                  <QrCode className="w-3.5 h-3.5" />
                  <span>Show QR Code</span>
                </button>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800 overflow-hidden">
              {loadingPending ? (
                <div className="p-12 text-center text-gray-500 text-sm">
                  <div className="w-8 h-8 border-2 border-amber-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                  Loading pending registrations...
                </div>
              ) : pendingStudents.length === 0 ? (
                <div className="p-12 text-center text-gray-500 text-sm">
                  <CheckCircle2 className="w-12 h-12 text-green-500 mx-auto mb-3 opacity-80" />
                  <p className="font-bold text-gray-700 dark:text-gray-300">No Pending Student Requests</p>
                  <p className="text-xs text-gray-400 mt-1">
                    All students are accepted and enrolled. Have new students scan the Registration QR code.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-gray-50/80 dark:bg-slate-800/60 border-b border-gray-200 dark:border-gray-800 text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                        <th className="px-5 py-3.5">Student & Roll No</th>
                        <th className="px-5 py-3.5">Contact / Email</th>
                        <th className="px-5 py-3.5">Department</th>
                        <th className="px-5 py-3.5">Requested Course</th>
                        <th className="px-5 py-3.5">Submitted On</th>
                        <th className="px-5 py-3.5 text-right">Accept / Review</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-gray-800/80">
                      {filteredPendingStudents.map((student) => (
                        <tr
                          key={student.id}
                          className="hover:bg-amber-50/40 dark:hover:bg-slate-800/40 transition"
                        >
                          {/* Name & Roll No */}
                          <td className="px-5 py-4">
                            <div className="flex items-center gap-3">
                              <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-amber-500 to-orange-600 text-white flex items-center justify-center font-bold text-xs shadow-sm flex-shrink-0">
                                {student.firstName?.[0]}
                                {student.lastName?.[0]}
                              </div>
                              <div>
                                <p className="font-bold text-sm text-gray-900 dark:text-white leading-tight">
                                  {student.firstName} {student.lastName}
                                </p>
                                <span className="text-xs font-mono font-bold text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/40 px-1.5 py-0.5 rounded mt-0.5 inline-block">
                                  {student.registrationNumber || "No Roll No"}
                                </span>
                              </div>
                            </div>
                          </td>

                          {/* Email & Phone */}
                          <td className="px-5 py-4">
                            <p className="text-sm text-gray-800 dark:text-gray-200">{student.email}</p>
                            {student.phone && (
                              <p className="text-xs text-gray-400 mt-0.5">{student.phone}</p>
                            )}
                          </td>

                          {/* Department & Semester */}
                          <td className="px-5 py-4 whitespace-nowrap">
                            <p className="text-sm font-medium text-gray-700 dark:text-gray-300">
                              {student.department}
                            </p>
                            <p className="text-xs text-gray-400">Sem {student.semester || 1}</p>
                          </td>

                          {/* Requested Course */}
                          <td className="px-5 py-4">
                            <span className="px-2.5 py-1 rounded-lg bg-purple-50 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300 text-xs font-bold">
                              {student.subject || "General Course"}
                            </span>
                          </td>

                          {/* Date */}
                          <td className="px-5 py-4 text-xs text-gray-500 dark:text-gray-400 whitespace-nowrap">
                            {new Date(student.createdAt).toLocaleDateString()}
                          </td>

                          {/* Actions */}
                          <td className="px-5 py-4 text-right whitespace-nowrap">
                            <div className="flex items-center justify-end gap-2">
                              <button
                                onClick={() => handleApproveStudent(student)}
                                disabled={approvingId === student.id}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-green-600 hover:bg-green-700 text-white rounded-xl text-xs font-bold shadow-sm transition disabled:opacity-50"
                                title="Accept registration and enroll student into all subjects"
                              >
                                {approvingId === student.id ? (
                                  <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                ) : (
                                  <UserCheck className="w-3.5 h-3.5" />
                                )}
                                <span>Accept & Enroll</span>
                              </button>

                              <button
                                onClick={() =>
                                  openEditModal({
                                    id: student.id,
                                    firstName: student.firstName,
                                    lastName: student.lastName,
                                    email: student.email,
                                    department: student.department,
                                    semester: student.semester,
                                    registrationNumber: student.registrationNumber,
                                    phone: student.phone,
                                    subject: student.subject,
                                    role: "STUDENT",
                                  })
                                }
                                className="p-1.5 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40 rounded-lg transition"
                                title="Edit details before accepting"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>

                              <button
                                onClick={() =>
                                  handleDelete(
                                    student.id,
                                    `${student.firstName} ${student.lastName}`
                                  )
                                }
                                className="p-1.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg transition"
                                title="Reject registration"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tab 2: ACTIVE USERS & ALLOTMENTS */}
        {currentTab === "ACTIVE" && (
          <div className="space-y-4">
            {/* Filter Controls & Search */}
            <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800 space-y-3">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                {/* Search Bar */}
                <div className="relative flex-1 min-w-[240px]">
                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input
                    type="text"
                    placeholder="Search by name, roll no, email, course, subject..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-10 pr-8 py-2 border border-gray-200 dark:border-gray-700 rounded-xl dark:bg-slate-800 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  {searchTerm && (
                    <button
                      onClick={() => setSearchTerm("")}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 p-0.5 cursor-pointer"
                      title="Clear search"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Filters: Course, Semester & Role */}
                <div className="flex flex-wrap items-center gap-2">
                  {/* Course Filter Dropdown */}
                  <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800 border border-gray-200 dark:border-gray-700 rounded-xl px-3 py-1.5">
                    <GraduationCap className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                    <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                      Course:
                    </span>
                    <select
                      value={courseFilter}
                      onChange={(e) => handleCourseFilterChange(e.target.value)}
                      className="bg-transparent text-xs font-bold text-gray-900 dark:text-white focus:outline-none cursor-pointer pr-1"
                    >
                      <option value="ALL" className="dark:bg-slate-800">All Courses</option>
                      {availableCourseOptions.map((c) => (
                        <option key={c} value={c} className="dark:bg-slate-800">
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Semester Filter Dropdown */}
                  <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800 border border-gray-200 dark:border-gray-700 rounded-xl px-3 py-1.5">
                    <Calendar className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                    <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                      Sem:
                    </span>
                    <select
                      value={semesterFilter}
                      onChange={(e) => setSemesterFilter(e.target.value)}
                      className="bg-transparent text-xs font-bold text-gray-900 dark:text-white focus:outline-none cursor-pointer pr-1"
                    >
                      <option value="ALL" className="dark:bg-slate-800">All Semesters</option>
                      {availableSemesterOptions.map((sem) => (
                        <option key={sem} value={String(sem)} className="dark:bg-slate-800">
                          Semester {sem === 1 ? "1st" : sem === 2 ? "2nd" : sem === 3 ? "3rd" : `${sem}th`}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Role Switcher */}
                  <div className="inline-flex rounded-xl bg-gray-100 dark:bg-slate-800 p-1">
                    {["ALL", "STUDENT", "TEACHER"].map((r) => (
                      <button
                        key={r}
                        onClick={() => setRoleFilter(r)}
                        className={`px-3 py-1.5 text-xs font-bold rounded-lg transition cursor-pointer ${
                          roleFilter === r
                            ? "bg-white dark:bg-slate-700 text-blue-600 dark:text-white shadow-sm"
                            : "text-gray-600 dark:text-gray-400 hover:text-gray-900"
                        }`}
                      >
                        {r === "ALL" ? "All Users" : r === "STUDENT" ? "Students" : "Teachers"}
                      </button>
                    ))}
                  </div>

                  {/* Reset Filters */}
                  {hasActiveFilters && (
                    <button
                      onClick={handleClearAllFilters}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-xl transition cursor-pointer"
                      title="Reset all filters"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Reset</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Active Filter Badges Bar */}
              {(hasActiveFilters || filteredUsers.length !== users.length) && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-gray-100 dark:border-gray-800 text-xs">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] text-gray-500 dark:text-gray-400 font-medium">
                      Showing <strong className="text-gray-900 dark:text-white">{filteredUsers.length}</strong> of {users.length} users:
                    </span>
                    {courseFilter !== "ALL" && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 font-bold text-[11px]">
                        Course: {courseFilter}
                        <button
                          onClick={() => setCourseFilter("ALL")}
                          className="hover:text-blue-900 ml-0.5 font-black cursor-pointer"
                          title="Remove course filter"
                        >
                          ×
                        </button>
                      </span>
                    )}
                    {semesterFilter !== "ALL" && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 font-bold text-[11px]">
                        Semester {semesterFilter}
                        <button
                          onClick={() => setSemesterFilter("ALL")}
                          className="hover:text-indigo-900 ml-0.5 font-black cursor-pointer"
                          title="Remove semester filter"
                        >
                          ×
                        </button>
                      </span>
                    )}
                    {roleFilter !== "ALL" && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-purple-50 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300 font-bold text-[11px]">
                        Role: {roleFilter === "STUDENT" ? "Students" : "Teachers"}
                        <button
                          onClick={() => setRoleFilter("ALL")}
                          className="hover:text-purple-900 ml-0.5 font-black cursor-pointer"
                          title="Remove role filter"
                        >
                          ×
                        </button>
                      </span>
                    )}
                  </div>

                  {filteredUsers.length === 0 && (
                    <span className="text-amber-600 dark:text-amber-400 text-xs font-semibold">
                      No users match the selected course & semester criteria.
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Users Table */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800 overflow-hidden">
              {loading ? (
                <div className="p-12 text-center text-gray-500 text-sm">
                  <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                  Loading users and class allotments...
                </div>
              ) : filteredUsers.length === 0 ? (
                <div className="p-12 text-center text-gray-500 text-sm">
                  <Users className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                  No users matching your criteria.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-gray-50/80 dark:bg-slate-800/60 border-b border-gray-200 dark:border-gray-800 text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                        <th className="px-5 py-3.5">User & Roll No</th>
                        <th className="px-5 py-3.5">Role</th>
                        <th className="px-5 py-3.5">Contact / Email</th>
                        <th className="px-5 py-3.5">Department & Course</th>
                        <th className="px-5 py-3.5">Allotted Classes & Subjects</th>
                        <th className="px-5 py-3.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-gray-800/80">
                      {filteredUsers.map((user) => {
                        const studentClasses = user.studentClasses || [];
                        const teacherClasses = user.teacherClasses || [];
                        const userCourse = getUserCanonicalCourse(user);
                        const userSem = getUserSemester(user);

                        return (
                          <tr
                            key={user.id}
                            className="hover:bg-blue-50/40 dark:hover:bg-slate-800/40 transition group"
                          >
                            {/* Name & Roll No */}
                            <td className="px-5 py-4">
                              <div className="flex items-center gap-3">
                                <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white flex items-center justify-center font-bold text-xs shadow-sm flex-shrink-0">
                                  {user.firstName?.[0]}
                                  {user.lastName?.[0]}
                                </div>
                                <div className="min-w-0">
                                  <p className="font-bold text-sm text-gray-900 dark:text-white leading-tight">
                                    {user.firstName} {user.lastName}
                                  </p>
                                  <div className="flex items-center gap-2 mt-0.5">
                                    {user.registrationNumber ? (
                                      <span className="text-xs font-mono font-bold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/40 px-1.5 py-0.5 rounded">
                                        {user.registrationNumber}
                                      </span>
                                    ) : (
                                      <span className="text-[11px] text-gray-400 italic">No Roll No</span>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </td>

                            {/* Role */}
                            <td className="px-5 py-4 whitespace-nowrap">
                              <span
                                className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                                  user.role === "STUDENT"
                                    ? "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300"
                                    : user.role === "TEACHER"
                                    ? "bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300"
                                    : "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300"
                                }`}
                              >
                                {user.role}
                              </span>
                            </td>

                            {/* Email / Contact */}
                            <td className="px-5 py-4">
                              <p className="text-sm text-gray-800 dark:text-gray-200">{user.email}</p>
                              {user.phone && (
                                <p className="text-xs text-gray-400 mt-0.5">{user.phone}</p>
                              )}
                            </td>

                            {/* Department, Course & Semester */}
                            <td className="px-5 py-4 whitespace-nowrap">
                              <p className="text-sm font-semibold text-gray-800 dark:text-gray-200">
                                {user.department || "-"}
                              </p>
                              <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                                {userCourse ? (
                                  <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold bg-blue-50 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 border border-blue-200/60 dark:border-blue-800/60">
                                    {userCourse}
                                  </span>
                                ) : (
                                  <span className="text-[11px] text-gray-400 italic">No Course</span>
                                )}
                                {userSem ? (
                                  <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-semibold bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-gray-300">
                                    Sem {userSem}
                                  </span>
                                ) : null}
                              </div>
                            </td>

                            {/* Allotted Classes / Subjects */}
                            <td className="px-5 py-4 max-w-xs">
                              {user.role === "STUDENT" ? (
                                studentClasses.length === 0 ? (
                                  <button
                                    onClick={() => openEditModal(user)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 hover:bg-amber-100 transition"
                                  >
                                    <AlertCircle className="w-3.5 h-3.5" />
                                    <span>No classes allotted • Allot Now</span>
                                  </button>
                                ) : (
                                  <div className="flex flex-wrap gap-1.5 items-center">
                                    {studentClasses.slice(0, 3).map((sc, i) => (
                                      <span
                                        key={i}
                                        className="px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 text-xs font-semibold"
                                      >
                                        {sc.class.subject}
                                        <span className="text-[10px] text-blue-500 ml-1">
                                          ({sc.class.name})
                                        </span>
                                      </span>
                                    ))}
                                    {studentClasses.length > 3 && (
                                      <span className="text-xs font-bold text-gray-500 bg-gray-100 dark:bg-slate-800 px-1.5 py-0.5 rounded-md">
                                        +{studentClasses.length - 3} more
                                      </span>
                                    )}
                                  </div>
                                )
                              ) : user.role === "TEACHER" ? (
                                teacherClasses.length === 0 ? (
                                  <span className="text-xs text-gray-400 italic">
                                    {user.subject ? `Teaches: ${user.subject}` : "No classes assigned"}
                                  </span>
                                ) : (
                                  <div className="flex flex-wrap gap-1.5 items-center">
                                    {teacherClasses.map((tc, i) => (
                                      <span
                                        key={i}
                                        className="inline-flex items-center gap-1 pl-2 pr-1 py-0.5 rounded-md bg-purple-50 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300 text-xs font-semibold group"
                                      >
                                        <span>
                                          {tc.subject} ({tc.name})
                                        </span>
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            handleRemoveTeacherClass(user, tc.id, tc.subject);
                                          }}
                                          title={`Remove ${tc.subject} from ${user.firstName}`}
                                          className="p-0.5 rounded hover:bg-purple-200 dark:hover:bg-purple-800 text-purple-600 hover:text-red-600 dark:text-purple-300 dark:hover:text-red-400 transition"
                                        >
                                          <X className="w-3 h-3" />
                                        </button>
                                      </span>
                                    ))}
                                  </div>
                                )
                              ) : (
                                <span className="text-xs text-gray-400">Department Admin</span>
                              )}
                            </td>

                            {/* Actions */}
                            <td className="px-5 py-4 text-right whitespace-nowrap">
                              <div className="flex items-center justify-end gap-2">
                                {user.role === "STUDENT" && (
                                  <button
                                    onClick={() => openTransferModal(user)}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-purple-50 hover:bg-purple-100 dark:bg-purple-900/30 dark:hover:bg-purple-900/50 text-purple-700 dark:text-purple-300 rounded-lg text-xs font-bold transition border border-purple-200/60 dark:border-purple-800"
                                    title="Transfer student to another course and reassign all subjects"
                                  >
                                    <ArrowRightLeft className="w-3.5 h-3.5" />
                                    <span>Transfer Course</span>
                                  </button>
                                )}
                                <button
                                  onClick={() => openEditModal(user)}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 hover:bg-blue-100 dark:bg-blue-900/30 dark:hover:bg-blue-900/50 text-blue-600 dark:text-blue-300 rounded-lg text-xs font-bold transition"
                                  title="Edit user details, password & allotments"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                  <span>Edit & Allot</span>
                                </button>
                                <button
                                  onClick={() =>
                                    handleDelete(user.id, `${user.firstName} ${user.lastName}`)
                                  }
                                  className="p-1.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg transition"
                                  title="Delete user"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* REGISTRATION QR CODE MODAL */}
        <AnimatePresence>
          {showQrModal && (
            <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-sm p-3 sm:p-6 flex items-center justify-center">
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-gray-100 dark:border-gray-800 max-w-md w-full overflow-hidden text-center p-6 space-y-5"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold">
                      <QrCode className="w-5 h-5" />
                    </div>
                    <div className="text-left">
                      <h3 className="font-extrabold text-base text-gray-900 dark:text-white leading-tight">
                        Student Registration QR
                      </h3>
                      <p className="text-xs text-gray-400">Scan to register for department</p>
                    </div>
                  </div>
                  <button
                    onClick={() => setShowQrModal(false)}
                    className="p-1.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 rounded-lg transition"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Optional Course Filter for QR */}
                <div className="text-left bg-gray-50 dark:bg-slate-800/50 p-3 rounded-2xl border border-gray-100 dark:border-gray-800">
                  <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                    Preset Target Course (Optional):
                  </label>
                  <select
                    value={qrSelectedCourse}
                    onChange={(e) => setQrSelectedCourse(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs border border-gray-200 dark:border-gray-700 rounded-xl dark:bg-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">Any / General Registration</option>
                    {courseNames.map((cn) => (
                      <option key={cn} value={cn}>
                        {cn}
                      </option>
                    ))}
                  </select>
                </div>

                {/* The QR Code Container */}
                <div className="bg-white p-5 rounded-2xl shadow-inner border border-gray-200 inline-block mx-auto">
                  <QRCodeSVG
                    value={registrationLink}
                    size={220}
                    level="H"
                    includeMargin={true}
                  />
                </div>

                <div className="space-y-1">
                  <p className="text-xs font-bold text-gray-800 dark:text-gray-200">
                    Students scan this with their phone camera
                  </p>
                  <p className="text-[11px] text-gray-500 dark:text-gray-400 max-w-xs mx-auto">
                    Students enter their own details (Roll No, Email, Password, Course). You will accept their request in <strong>Student Registration Requests</strong>.
                  </p>
                </div>

                {/* Actions */}
                <div className="space-y-2 pt-2 border-t border-gray-100 dark:border-gray-800">
                  <button
                    onClick={handleCopyLink}
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-blue-50 hover:bg-blue-100 dark:bg-blue-900/40 dark:hover:bg-blue-900/60 text-blue-700 dark:text-blue-300 font-bold rounded-xl text-xs transition"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy Registration Link</span>
                  </button>

                  <a
                    href={registrationLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-gray-100 hover:bg-gray-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-gray-800 dark:text-gray-200 font-semibold rounded-xl text-xs transition"
                  >
                    <span>Open Registration Page</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* EDIT USER & ALLOTMENTS MODAL */}
        <AnimatePresence>
          {editingUser && (
            <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-sm p-3 sm:p-6 flex items-center justify-center">
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-gray-100 dark:border-gray-800 max-w-3xl w-full max-h-[92vh] flex flex-col overflow-hidden"
              >
                {/* Modal Header */}
                <div className="px-6 py-4 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between bg-gray-50/50 dark:bg-slate-800/40">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center font-bold">
                      <Edit3 className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="text-lg font-bold text-gray-900 dark:text-white">
                        Edit User & Class Allotments
                      </h2>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        {editingUser.firstName} {editingUser.lastName} ({editingUser.email})
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={closeEditModal}
                    className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 rounded-lg transition"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Modal Body */}
                <div className="p-6 overflow-y-auto space-y-6">
                  {/* Basic Information */}
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 mb-3 flex items-center gap-1.5">
                      <Users className="w-4 h-4" />
                      <span>Personal & Account Details</span>
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                          First Name *
                        </label>
                        <input
                          type="text"
                          value={editForm.firstName}
                          onChange={(e) => setEditForm({ ...editForm, firstName: e.target.value })}
                          className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-xl dark:bg-slate-800 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                          Last Name *
                        </label>
                        <input
                          type="text"
                          value={editForm.lastName}
                          onChange={(e) => setEditForm({ ...editForm, lastName: e.target.value })}
                          className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-xl dark:bg-slate-800 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                          Email Address *
                        </label>
                        <input
                          type="email"
                          value={editForm.email}
                          onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                          className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-xl dark:bg-slate-800 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                          Phone Number
                        </label>
                        <input
                          type="text"
                          value={editForm.phone}
                          onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                          placeholder="+91..."
                          className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-xl dark:bg-slate-800 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Password Reset Section */}
                  <div className="bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-900/40 rounded-xl p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <Lock className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                      <h4 className="text-xs font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                        Password Reset (Admin / HOD Control)
                      </h4>
                    </div>
                    <p className="text-xs text-amber-700/80 dark:text-amber-400 mb-3">
                      Leave empty to keep the user&apos;s current password unchanged. Enter a new password below to reset it immediately.
                    </p>
                    <div className="relative max-w-md">
                      <input
                        type={showPassword ? "text" : "password"}
                        placeholder="Type new password (e.g. Demo@123)"
                        value={editForm.password}
                        onChange={(e) => setEditForm({ ...editForm, password: e.target.value })}
                        className="w-full pr-10 pl-3 py-2 text-sm border border-amber-300 dark:border-amber-800 rounded-xl dark:bg-slate-800 dark:text-white focus:ring-2 focus:ring-amber-500 focus:outline-none font-mono"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {/* Academic & Role Info */}
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 mb-3 flex items-center gap-1.5">
                      <GraduationCap className="w-4 h-4" />
                      <span>Academic & Department Details</span>
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                          Role
                        </label>
                        <select
                          value={editForm.role}
                          onChange={(e) => setEditForm({ ...editForm, role: e.target.value })}
                          className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-xl dark:bg-slate-800 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                        >
                          <option value="STUDENT">STUDENT</option>
                          <option value="TEACHER">TEACHER</option>
                          <option value="HOD">HOD</option>
                          <option value="ADMIN">ADMIN</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                          Roll / Reg Number
                        </label>
                        <input
                          type="text"
                          value={editForm.registrationNumber}
                          onChange={(e) =>
                            setEditForm({ ...editForm, registrationNumber: e.target.value })
                          }
                          placeholder="e.g. MCA-2024-001"
                          className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-xl dark:bg-slate-800 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none font-mono"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                          Department
                        </label>
                        <input
                          type="text"
                          value={editForm.department}
                          onChange={(e) =>
                            setEditForm({ ...editForm, department: e.target.value })
                          }
                          placeholder="e.g. Computer Science"
                          className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-xl dark:bg-slate-800 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                          Semester
                        </label>
                        <input
                          type="number"
                          min="1"
                          max="10"
                          value={editForm.semester}
                          onChange={(e) =>
                            setEditForm({ ...editForm, semester: e.target.value })
                          }
                          placeholder="e.g. 1"
                          className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-xl dark:bg-slate-800 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                        />
                      </div>

                      {editForm.role === "TEACHER" && (
                        <div className="sm:col-span-2">
                          <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                            Primary Subject (Teacher)
                          </label>
                          <input
                            type="text"
                            value={editForm.subject}
                            onChange={(e) =>
                              setEditForm({ ...editForm, subject: e.target.value })
                            }
                            placeholder="e.g. Data Structures & Algorithms"
                            className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-xl dark:bg-slate-800 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                          />
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Course & Class Allotment Manager (Only for STUDENTS) */}
                  {editForm.role === "STUDENT" && (
                    <div className="pt-2 border-t border-gray-100 dark:border-gray-800 space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <h3 className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 flex items-center gap-1.5">
                            <BookOpen className="w-4 h-4" />
                            <span>Course & Class Allotments</span>
                          </h3>
                          <p className="text-xs text-gray-500 dark:text-gray-400">
                            Select an entire course to allot all its subjects, or pick individual subjects below.
                          </p>
                        </div>

                        <span className="text-xs font-bold bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300 px-3 py-1 rounded-full w-fit">
                          {editForm.assignedClassIds.length} Subjects Allotted
                        </span>
                      </div>

                      {/* Transfer Course Banner */}
                      <div className="p-3 bg-purple-50 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-800 rounded-xl flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-purple-900 dark:text-purple-200">
                            Looking to transfer this student to a different course entirely?
                          </p>
                          <p className="text-[11px] text-purple-700 dark:text-purple-300">
                            Use the Transfer Course wizard to switch program & auto-allot all subjects.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const u = editingUser;
                            closeEditModal();
                            if (u) openTransferModal(u);
                          }}
                          className="px-3 py-1.5 bg-purple-600 hover:bg-purple-700 text-white rounded-lg text-xs font-bold whitespace-nowrap shadow-sm transition inline-flex items-center gap-1.5 flex-shrink-0"
                        >
                          <ArrowRightLeft className="w-3.5 h-3.5" />
                          <span>Transfer Course</span>
                        </button>
                      </div>

                      {/* Quick Course Presets */}
                      {courseNames.length > 0 && (
                        <div className="bg-blue-50/50 dark:bg-blue-950/20 p-3.5 rounded-xl border border-blue-100 dark:border-blue-900/40">
                          <label className="block text-xs font-bold text-gray-800 dark:text-gray-200 mb-2">
                            Quick Course Preset (Allot All Subjects in Course):
                          </label>
                          <div className="flex flex-wrap gap-2">
                            {courseNames.map((cName) => {
                              const semNum = Number(editForm.semester) || 1;
                              const allCourseClasses = coursesMap.get(cName) || [];
                              const semClasses = allCourseClasses.filter((c) => c.semester === semNum);
                              const targetClasses = semClasses.length > 0 ? semClasses : allCourseClasses;
                              const allEnrolled = targetClasses.length > 0 && targetClasses.every((c) =>
                                editForm.assignedClassIds.includes(c.id)
                              );

                              return (
                                <div key={cName} className="inline-flex rounded-lg overflow-hidden border border-blue-200 dark:border-blue-800 text-xs">
                                  <button
                                    type="button"
                                    onClick={() => handleApplyCoursePreset(cName)}
                                    className={`px-3 py-1.5 font-bold transition flex items-center gap-1.5 ${
                                      allEnrolled
                                        ? "bg-blue-600 text-white"
                                        : "bg-white dark:bg-slate-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100"
                                    }`}
                                  >
                                    <PlusCircle className="w-3.5 h-3.5" />
                                    <span>{cName} (Sem {semNum}: {semClasses.length} subj)</span>
                                  </button>
                                  {allEnrolled && (
                                    <button
                                      type="button"
                                      onClick={() => handleRemoveAllCourseClasses(cName)}
                                      className="px-2 py-1.5 bg-red-100 text-red-600 hover:bg-red-200 dark:bg-red-950/40 dark:text-red-400 transition"
                                      title="Remove all subjects of this course"
                                    >
                                      <X className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Subject Selection Checklist grouped by Course */}
                      <div className="space-y-3 max-h-60 overflow-y-auto pr-1">
                        {courseNames.length === 0 ? (
                          <p className="text-xs text-gray-500 italic p-3 text-center">
                            No classes or courses found in the system. Add courses in Courses & Subjects first.
                          </p>
                        ) : (
                          courseNames.map((cName) => {
                            const courseClasses = coursesMap.get(cName) || [];

                            return (
                              <div
                                key={cName}
                                className="border border-gray-200 dark:border-gray-800 rounded-xl p-3 bg-gray-50/40 dark:bg-slate-800/40"
                              >
                                <div className="flex items-center justify-between mb-2">
                                  <span className="text-xs font-bold text-gray-900 dark:text-white uppercase tracking-wider">
                                    {cName}
                                  </span>
                                  <span className="text-[11px] text-gray-400">
                                    {courseClasses.length} subjects
                                  </span>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                  {courseClasses.map((cls) => {
                                    const isSelected = editForm.assignedClassIds.includes(cls.id);

                                    return (
                                      <button
                                        key={cls.id}
                                        type="button"
                                        onClick={() => handleToggleClass(cls.id)}
                                        className={`p-2.5 rounded-xl border text-left transition flex items-start gap-2.5 ${
                                          isSelected
                                            ? "border-blue-500 bg-blue-50/80 dark:bg-blue-900/30 text-blue-900 dark:text-blue-100"
                                            : "border-gray-200 dark:border-gray-700 bg-white dark:bg-slate-800 text-gray-700 dark:text-gray-300 hover:border-gray-300"
                                        }`}
                                      >
                                        <div className="mt-0.5 flex-shrink-0">
                                          {isSelected ? (
                                            <CheckSquare className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                                          ) : (
                                            <Square className="w-4 h-4 text-gray-400" />
                                          )}
                                        </div>
                                        <div className="min-w-0">
                                          <p className="text-xs font-bold truncate leading-tight">
                                            {cls.subject}
                                          </p>
                                          <p className="text-[10px] text-gray-500 dark:text-gray-400 mt-0.5">
                                            Sec {cls.section} • Sem {cls.semester}
                                          </p>
                                        </div>
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>
                    </div>
                  )}

                  {/* Teacher Subject Allotment Manager */}
                  {editForm.role === "TEACHER" && (
                    <div className="pt-2 border-t border-gray-100 dark:border-gray-800 space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <h3 className="text-xs font-bold uppercase tracking-wider text-purple-600 dark:text-purple-400 flex items-center gap-1.5">
                            <BookOpen className="w-4 h-4" />
                            <span>Teacher Subject Allotments</span>
                          </h3>
                          <p className="text-xs text-gray-500 dark:text-gray-400">
                            Remove allotted subjects or assign new subjects to this teacher.
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300 px-3 py-1 rounded-full w-fit">
                            {editForm.assignedClassIds.length} Subjects Allotted
                          </span>
                          {editForm.assignedClassIds.length > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                if (confirm("Remove all allotted subjects from this teacher?")) {
                                  setEditForm((prev) => ({ ...prev, assignedClassIds: [] }));
                                }
                              }}
                              className="text-xs font-bold text-red-600 dark:text-red-400 hover:underline px-2 py-1 rounded-md hover:bg-red-50 dark:hover:bg-red-950/30 transition"
                            >
                              Remove All
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Currently Allotted Subjects Pills */}
                      {editForm.assignedClassIds.length > 0 ? (
                        <div className="p-3 bg-purple-50/60 dark:bg-purple-950/20 border border-purple-100 dark:border-purple-900/40 rounded-xl space-y-2">
                          <label className="block text-[11px] font-bold uppercase tracking-wider text-purple-900 dark:text-purple-300">
                            Currently Allotted Subjects:
                          </label>
                          <div className="flex flex-wrap gap-2">
                            {editForm.assignedClassIds.map((cid) => {
                              const cls = availableClasses.find((c) => c.id === cid);
                              const label = cls ? `${cls.subject} (${cls.name})` : cid;
                              return (
                                <span
                                  key={cid}
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-purple-200 dark:border-purple-800 text-xs font-semibold text-purple-700 dark:text-purple-300 shadow-sm"
                                >
                                  <span>{label}</span>
                                  <button
                                    type="button"
                                    onClick={() => handleToggleClass(cid)}
                                    className="p-0.5 rounded hover:bg-red-100 text-gray-400 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400 transition"
                                    title="Remove this subject allotment"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                </span>
                              );
                            })}
                          </div>
                        </div>
                      ) : (
                        <div className="p-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-xl text-xs text-amber-800 dark:text-amber-300 flex items-center gap-2">
                          <AlertCircle className="w-4 h-4 flex-shrink-0" />
                          <span>No subjects currently allotted to this teacher. Select subjects below to allot them.</span>
                        </div>
                      )}

                      {/* Available Subjects Selection Checklist */}
                      <div className="space-y-3 max-h-60 overflow-y-auto pr-1">
                        {courseNames.length === 0 ? (
                          <p className="text-xs text-gray-500 italic p-3 text-center">
                            No classes or courses found in the system.
                          </p>
                        ) : (
                          courseNames.map((cName) => {
                            const courseClasses = coursesMap.get(cName) || [];
                            return (
                              <div
                                key={cName}
                                className="border border-gray-200 dark:border-gray-800 rounded-xl p-3 bg-gray-50/40 dark:bg-slate-800/40"
                              >
                                <div className="flex items-center justify-between mb-2">
                                  <span className="text-xs font-bold text-gray-800 dark:text-gray-200">
                                    {cName} ({courseClasses.length} subjects)
                                  </span>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                  {courseClasses.map((cls) => {
                                    const isSelected = editForm.assignedClassIds.includes(cls.id);
                                    return (
                                      <button
                                        key={cls.id}
                                        type="button"
                                        onClick={() => handleToggleClass(cls.id)}
                                        className={`p-2.5 rounded-xl border text-left transition flex items-start gap-2.5 ${
                                          isSelected
                                            ? "border-purple-500 bg-purple-50/80 dark:bg-purple-900/30 text-purple-900 dark:text-purple-100"
                                            : "border-gray-200 dark:border-gray-700 bg-white dark:bg-slate-800 text-gray-700 dark:text-gray-300 hover:border-gray-300"
                                        }`}
                                      >
                                        <div className="mt-0.5 flex-shrink-0">
                                          {isSelected ? (
                                            <CheckSquare className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                                          ) : (
                                            <Square className="w-4 h-4 text-gray-400" />
                                          )}
                                        </div>
                                        <div className="min-w-0 flex-1">
                                          <p className="text-xs font-bold truncate leading-tight">
                                            {cls.subject}
                                          </p>
                                          <p className="text-[10px] text-gray-500 dark:text-gray-400 mt-0.5">
                                            Sec {cls.section} • Sem {cls.semester}
                                          </p>
                                        </div>
                                        {isSelected && (
                                          <span className="text-[10px] font-bold text-red-500 dark:text-red-400">
                                            Remove
                                          </span>
                                        )}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Modal Footer */}
                <div className="px-6 py-4 border-t border-gray-100 dark:border-gray-800 bg-gray-50/50 dark:bg-slate-800/40 flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={closeEditModal}
                    className="px-4 py-2 text-sm font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-xl transition"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleSaveEdit}
                    className="inline-flex items-center gap-2 px-5 py-2 text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 rounded-xl transition shadow-md"
                  >
                    {saving ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        <span>Saving Details...</span>
                      </>
                    ) : (
                      <>
                        <Check className="w-4 h-4" />
                        <span>Save & Confirm Details</span>
                      </>
                    )}
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* TRANSFER STUDENT COURSE MODAL */}
        <AnimatePresence>
          {transferStudent && (
            <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-sm p-3 sm:p-6 flex items-center justify-center">
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-gray-100 dark:border-gray-800 max-w-xl w-full overflow-hidden flex flex-col"
              >
                {/* Modal Header */}
                <div className="px-6 py-4 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between bg-gradient-to-r from-purple-50 to-indigo-50 dark:from-purple-950/40 dark:to-indigo-950/40">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-purple-600 text-white flex items-center justify-center font-bold shadow-md">
                      <ArrowRightLeft className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="text-lg font-extrabold text-gray-900 dark:text-white">
                        Transfer Student Course
                      </h2>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        Reassign course & auto-allot all new subjects
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => setTransferStudent(null)}
                    className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 rounded-xl transition"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Modal Body */}
                <div className="p-6 space-y-5 overflow-y-auto max-h-[75vh]">
                  {/* Student Details Card */}
                  <div className="p-4 bg-gray-50 dark:bg-slate-800/60 rounded-2xl border border-gray-100 dark:border-gray-700/60 flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-blue-600 text-white font-bold text-sm flex items-center justify-center flex-shrink-0">
                      {transferStudent.firstName?.[0]}
                      {transferStudent.lastName?.[0]}
                    </div>
                    <div className="min-w-0 flex-1">
                      <h4 className="font-bold text-sm text-gray-900 dark:text-white">
                        {transferStudent.firstName} {transferStudent.lastName}
                      </h4>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        {transferStudent.email}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 mt-1.5">
                        {transferStudent.registrationNumber && (
                          <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-900/40 text-blue-600 dark:text-blue-300">
                            Roll: {transferStudent.registrationNumber}
                          </span>
                        )}
                        <span className="text-[11px] px-2 py-0.5 rounded bg-gray-200 dark:bg-slate-700 text-gray-700 dark:text-gray-300 font-medium">
                          Dept: {transferStudent.department || "General"}
                        </span>
                        <span className="text-[11px] px-2 py-0.5 rounded bg-purple-50 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300 font-bold">
                          Current Course: {Array.from(new Set(transferStudent.studentClasses?.map((sc) => sc.class.name) || [])).join(", ") || transferStudent.subject || "None"}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Target Course Selector */}
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                          Select New Destination Course *
                        </label>
                        <select
                          value={transferTargetCourse}
                          onChange={(e) => handleTransferCourseChange(e.target.value)}
                          className="w-full px-3.5 py-2.5 text-sm font-semibold border border-purple-200 dark:border-purple-800 rounded-xl dark:bg-slate-800 dark:text-white focus:ring-2 focus:ring-purple-500 focus:outline-none"
                        >
                          <option value="">-- Choose New Course --</option>
                          {courseNames.map((cn) => {
                            const semNum = Number(transferTargetSemester) || 1;
                            const semClasses = (coursesMap.get(cn) || []).filter((c) => c.semester === semNum);
                            return (
                              <option key={cn} value={cn}>
                                {cn} {semClasses.length > 0 ? `(${semClasses.length} sem ${semNum} subjects)` : `(No sem ${semNum} subjects)`}
                              </option>
                            );
                          })}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                          Semester *
                        </label>
                        <select
                          value={transferTargetSemester}
                          onChange={(e) => setTransferTargetSemester(Number(e.target.value))}
                          className="w-full px-3.5 py-2.5 text-sm font-semibold border border-gray-200 dark:border-gray-700 rounded-xl dark:bg-slate-800 dark:text-white focus:ring-2 focus:ring-purple-500 focus:outline-none"
                        >
                          {getTransferAllowedSemesters(transferTargetCourse).map((s) => {
                            const count = (coursesMap.get(transferTargetCourse) || []).filter((c) => c.semester === s).length;
                            return (
                              <option key={s} value={s}>
                                Sem {s} {count > 0 ? `(${count} subjects)` : `(No subjects)`}
                              </option>
                            );
                          })}
                        </select>
                      </div>
                    </div>

                    {/* Notice */}
                    <div className="p-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/40 rounded-xl flex items-start gap-2.5">
                      <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
                      <p className="text-xs text-amber-800 dark:text-amber-300">
                        Transferring will automatically unenroll this student from their previous courses and enroll them strictly into the selected Semester {transferTargetSemester} subjects of {transferTargetCourse}.
                      </p>
                    </div>

                    {/* Preview of Subjects to be allotted */}
                    {transferTargetCourse && (() => {
                      const semNum = Number(transferTargetSemester) || 1;
                      const allCourseClasses = coursesMap.get(transferTargetCourse) || [];
                      const semesterFilteredClasses = allCourseClasses.filter((c) => c.semester === semNum);

                      return (
                        <div className="space-y-2">
                          <div className="flex items-center justify-between flex-wrap gap-2">
                            <label className="text-xs font-bold text-gray-700 dark:text-gray-300">
                              Subjects to be Allotted in {transferTargetCourse} (Semester {semNum}):
                            </label>
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300">
                                {transferSelectedClassIds.length} of {semesterFilteredClasses.length} Selected
                              </span>
                              {semesterFilteredClasses.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() => setTransferSelectedClassIds(semesterFilteredClasses.map((c) => c.id))}
                                  className="text-[10px] font-bold text-purple-600 hover:text-purple-700 underline"
                                >
                                  Select All
                                </button>
                              )}
                            </div>
                          </div>

                          {semesterFilteredClasses.length === 0 ? (
                            <div className="p-3.5 bg-amber-50/90 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 rounded-xl text-xs text-amber-800 dark:text-amber-300">
                              ⚠️ No subjects configured for {transferTargetCourse} — Semester {semNum}. Only subjects belonging to Semester {semNum} can be allotted to this student.
                            </div>
                          ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto p-1">
                              {semesterFilteredClasses.map((cls) => {
                                const isSelected = transferSelectedClassIds.includes(cls.id);
                                return (
                                  <button
                                    key={cls.id}
                                    type="button"
                                    onClick={() => {
                                      setTransferSelectedClassIds((prev) =>
                                        prev.includes(cls.id)
                                          ? prev.filter((id) => id !== cls.id)
                                          : [...prev, cls.id]
                                      );
                                    }}
                                    className={`p-2.5 rounded-xl border text-left transition flex items-center justify-between gap-2 ${
                                      isSelected
                                        ? "border-purple-500 bg-purple-50/80 dark:bg-purple-900/30 text-purple-900 dark:text-purple-100"
                                        : "border-gray-200 dark:border-gray-700 bg-white dark:bg-slate-800 text-gray-500 opacity-60 hover:opacity-100"
                                    }`}
                                  >
                                    <div className="flex items-center gap-2 min-w-0">
                                      <div
                                        className={`w-4 h-4 rounded flex items-center justify-center text-[10px] flex-shrink-0 ${
                                          isSelected
                                            ? "bg-purple-600 text-white font-bold"
                                            : "border border-gray-300 dark:border-gray-600"
                                        }`}
                                      >
                                        {isSelected ? "✓" : ""}
                                      </div>
                                      <div className="min-w-0">
                                        <p className="text-xs font-bold truncate">{cls.subject}</p>
                                        <p className="text-[10px] text-gray-500 dark:text-gray-400">
                                          Sec {cls.section} • Sem {cls.semester}
                                        </p>
                                      </div>
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                </div>

                {/* Modal Footer */}
                <div className="px-6 py-4 border-t border-gray-100 dark:border-gray-800 bg-gray-50/50 dark:bg-slate-800/40 flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setTransferStudent(null)}
                    className="px-4 py-2 text-sm font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-xl transition"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={
                      transferring ||
                      !transferTargetCourse ||
                      transferSelectedClassIds.length === 0
                    }
                    onClick={handleConfirmTransfer}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-bold text-white bg-purple-600 hover:bg-purple-700 disabled:opacity-50 rounded-xl transition shadow-md"
                  >
                    {transferring ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        <span>Transferring Student...</span>
                      </>
                    ) : (
                      <>
                        <RefreshCw className="w-4 h-4" />
                        <span>Confirm Course Transfer</span>
                      </>
                    )}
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

export default function ManageUsersPage() {
  return (
    <Suspense
      fallback={
        <DashboardLayout>
          <div className="p-12 text-center text-gray-500 text-sm">
            <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
            Loading user & enrollment manager...
          </div>
        </DashboardLayout>
      }
    >
      <ManageUsersContent />
    </Suspense>
  );
}
