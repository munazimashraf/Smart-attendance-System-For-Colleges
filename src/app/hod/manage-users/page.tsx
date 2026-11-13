"use client";

import { useState, useEffect, useMemo } from "react";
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
} from "lucide-react";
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

interface AvailableClass {
  id: string;
  name: string;
  subject: string;
  section: string;
  department: string;
  semester: number;
}

export default function ManageUsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [availableClasses, setAvailableClasses] = useState<AvailableClass[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");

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

  useEffect(() => {
    fetchUsers();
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
      const list = map.get(cls.name) || [];
      list.push(cls);
      map.set(cls.name, list);
    });
    return map;
  }, [availableClasses]);

  const courseNames = useMemo(() => Array.from(coursesMap.keys()), [coursesMap]);

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Are you sure you want to permanently delete ${name}? This will remove all their records.`)) return;

    try {
      await axios.delete(`/api/users/${id}`);
      toast.success("User deleted successfully");
      setUsers((prev) => prev.filter((u) => u.id !== id));
    } catch (error: any) {
      toast.error(error.response?.data?.error || "Failed to delete user");
    }
  };

  const openEditModal = (user: User) => {
    setEditingUser(user);
    const existingClassIds = user.studentClasses?.map((sc) => sc.class.id) || [];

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
      password: "", // blank unless resetting
      assignedClassIds: existingClassIds,
    });
    setShowPassword(false);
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

    const courseClasses = coursesMap.get(courseName) || [];
    const courseClassIds = courseClasses.map((c) => c.id);

    setEditForm((prev) => {
      // Add all class IDs of this course that aren't already selected
      const merged = Array.from(new Set([...prev.assignedClassIds, ...courseClassIds]));
      return {
        ...prev,
        assignedClassIds: merged,
      };
    });
    toast.success(`Added ${courseClassIds.length} subjects from "${courseName}"`);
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

      if (editForm.role === "STUDENT") {
        payload.assignedClassIds = editForm.assignedClassIds;
      }

      const res = await axios.put(`/api/users/${editingUser.id}`, payload);
      toast.success("User details and class allotments updated successfully!");

      setUsers((prev) => prev.map((u) => (u.id === editingUser.id ? res.data : u)));
      closeEditModal();
    } catch (error: any) {
      console.error("Save user error:", error);
      toast.error(error.response?.data?.error || "Failed to update user");
    } finally {
      setSaving(false);
    }
  };

  // Search filter
  const filteredUsers = users.filter((user) => {
    const s = searchTerm.toLowerCase();
    const fullName = `${user.firstName} ${user.lastName}`.toLowerCase();
    const email = user.email.toLowerCase();
    const rollNo = (user.registrationNumber || "").toLowerCase();
    const dept = (user.department || "").toLowerCase();
    const studentClassesStr = (user.studentClasses || [])
      .map((sc) => `${sc.class.name} ${sc.class.subject}`)
      .join(" ")
      .toLowerCase();
    const teacherClassesStr = (user.teacherClasses || [])
      .map((tc) => `${tc.name} ${tc.subject}`)
      .join(" ")
      .toLowerCase();

    return (
      fullName.includes(s) ||
      email.includes(s) ||
      rollNo.includes(s) ||
      dept.includes(s) ||
      studentClassesStr.includes(s) ||
      teacherClassesStr.includes(s)
    );
  });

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
                Manage Users & Class Allotments
              </h1>
              <p className="text-blue-100 text-sm sm:text-base mt-1">
                Full administration of student details, passwords, roll numbers, and course/subject allotments.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="bg-white/10 backdrop-blur-md border border-white/20 px-4 py-2 rounded-xl text-center">
              <span className="text-xs uppercase tracking-wider text-blue-200 block font-semibold">
                Students
              </span>
              <span className="text-xl font-bold">{studentCount}</span>
            </div>
            <div className="bg-white/10 backdrop-blur-md border border-white/20 px-4 py-2 rounded-xl text-center">
              <span className="text-xs uppercase tracking-wider text-blue-200 block font-semibold">
                Teachers
              </span>
              <span className="text-xl font-bold">{teacherCount}</span>
            </div>
          </div>
        </motion.div>

        {/* Filter Controls & Search */}
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl shadow-sm border border-gray-100 dark:border-gray-800 flex flex-col sm:flex-row gap-3 justify-between items-center">
          <div className="relative w-full sm:w-96">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search by name, roll no, email, course..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-200 dark:border-gray-700 rounded-xl dark:bg-slate-800 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <span className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider whitespace-nowrap">
              Role:
            </span>
            <div className="inline-flex rounded-xl bg-gray-100 dark:bg-slate-800 p-1">
              {["ALL", "STUDENT", "TEACHER"].map((r) => (
                <button
                  key={r}
                  onClick={() => setRoleFilter(r)}
                  className={`px-3 py-1.5 text-xs font-bold rounded-lg transition ${
                    roleFilter === r
                      ? "bg-white dark:bg-slate-700 text-blue-600 dark:text-white shadow-sm"
                      : "text-gray-600 dark:text-gray-400 hover:text-gray-900"
                  }`}
                >
                  {r === "ALL" ? "All Users" : r === "STUDENT" ? "Students" : "Teachers"}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Users Table (Desktop) / Cards (Mobile) */}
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
                    <th className="px-5 py-3.5">Department</th>
                    <th className="px-5 py-3.5">Allotted Classes & Subjects</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-800/80">
                  {filteredUsers.map((user) => {
                    const studentClasses = user.studentClasses || [];
                    const teacherClasses = user.teacherClasses || [];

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

                        {/* Department */}
                        <td className="px-5 py-4 whitespace-nowrap">
                          <p className="text-sm font-medium text-gray-700 dark:text-gray-300">
                            {user.department || "-"}
                          </p>
                          {user.semester && (
                            <p className="text-xs text-gray-400">Sem {user.semester}</p>
                          )}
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
                                    className="px-2 py-0.5 rounded-md bg-purple-50 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300 text-xs font-semibold"
                                  >
                                    {tc.subject} ({tc.name})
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

        {/* Edit User & Allotments Modal */}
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

                      {/* Quick Course Presets */}
                      {courseNames.length > 0 && (
                        <div className="bg-blue-50/50 dark:bg-blue-950/20 p-3.5 rounded-xl border border-blue-100 dark:border-blue-900/40">
                          <label className="block text-xs font-bold text-gray-800 dark:text-gray-200 mb-2">
                            Quick Course Preset (Allot All Subjects in Course):
                          </label>
                          <div className="flex flex-wrap gap-2">
                            {courseNames.map((cName) => {
                              const courseClasses = coursesMap.get(cName) || [];
                              const allEnrolled = courseClasses.every((c) =>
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
                                    <span>{cName} ({courseClasses.length} subj)</span>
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
                        <span>Saving Changes...</span>
                      </>
                    ) : (
                      <>
                        <Check className="w-4 h-4" />
                        <span>Save All Details</span>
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
