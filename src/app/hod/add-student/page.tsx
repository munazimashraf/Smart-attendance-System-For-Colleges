"use client";

import { useState, useEffect } from "react";
import { useSession } from "next-auth/react";
import DashboardLayout from "@/components/layout/dashboard-layout";
import { motion } from "framer-motion";
import { UserPlus, CheckCircle, GraduationCap, BookOpen, Hash } from "lucide-react";
import axios from "axios";
import toast from "react-hot-toast";
import Link from "next/link";

interface Course {
  courseName: string;
  department: string;
  totalSubjects: number;
  subjects: Array<{
    id: string;
    subject: string;
    semester: number;
    section: string;
  }>;
}

export default function AddStudentPage() {
  const { data: session } = useSession();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("Demo@123");
  const [registrationNumber, setRegistrationNumber] = useState("");
  const [department, setDepartment] = useState("");
  const [semester, setSemester] = useState(1);
  const [selectedCourse, setSelectedCourse] = useState("");
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [enrolledSubjectsCount, setEnrolledSubjectsCount] = useState(0);

  useEffect(() => {
    const hodDepartment = (session?.user as any)?.department;
    if (hodDepartment) {
      setDepartment(hodDepartment);
    }
  }, [session]);

  useEffect(() => {
    fetchCourses();
  }, []);

  const fetchCourses = async () => {
    try {
      const res = await axios.get("/api/courses");
      setCourses(res.data);
      if (res.data.length > 0 && !selectedCourse) {
        setSelectedCourse(res.data[0].courseName);
      }
    } catch (error) {
      console.error("Failed to load courses:", error);
    }
  };

  const currentCourse = courses.find((c) => c.courseName === selectedCourse);
  const courseSubjects = currentCourse?.subjects || [];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!firstName.trim() || !lastName.trim() || !email.trim()) {
      toast.error("Please fill all required student details");
      return;
    }

    if (!registrationNumber.trim()) {
      toast.error("Student Roll Number / Registration Number is required");
      return;
    }

    if (!selectedCourse) {
      toast.error("Please select a course to enroll the student in");
      return;
    }

    setLoading(true);
    setSuccess(false);

    try {
      // 1. Register the student with Roll Number
      const res = await axios.post("/api/register", {
        email: email.trim(),
        password,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        role: "STUDENT",
        department: department || currentCourse?.department || "Computer Science",
        semester: Number(semester),
        registrationNumber: registrationNumber.trim(),
      });

      const newStudent = res.data;

      // 2. Automatically enroll student in all subjects of the selected course
      let count = 0;
      try {
        const enrollRes = await axios.post("/api/classes/enroll", {
          studentId: newStudent.id,
          courseName: selectedCourse,
          semester: Number(semester),
        });
        count = enrollRes.data.enrolledCount || 0;
        setEnrolledSubjectsCount(count);
      } catch (enrollErr) {
        console.error("Course enrollment notice:", enrollErr);
      }

      toast.success(
        `Student ${firstName} ${lastName} (Roll No: ${registrationNumber.trim()}) registered and enrolled in ${selectedCourse} (${count} subjects)!`
      );
      setSuccess(true);

      // Reset form
      setFirstName("");
      setLastName("");
      setEmail("");
      setPassword("Demo@123");
      setRegistrationNumber("");

      setTimeout(() => setSuccess(false), 5000);
    } catch (error: any) {
      const msg = error?.response?.data?.error || "Failed to add student";
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6 max-w-2xl mx-auto">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-gradient-to-r from-blue-600 to-indigo-600 rounded-xl p-6 text-white shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-center gap-3">
            <UserPlus className="w-8 h-8 flex-shrink-0" />
            <div>
              <h2 className="text-2xl font-bold">Add New Student</h2>
              <p className="text-blue-100 mt-1 text-sm">
                Register a student with Roll Number and automatically allot all course subjects
              </p>
            </div>
          </div>

          <Link
            href="/hod/manage-users"
            className="px-3.5 py-2 bg-white/10 hover:bg-white/20 border border-white/20 rounded-xl text-white text-xs font-bold transition flex items-center gap-1.5 self-start sm:self-auto backdrop-blur-sm whitespace-nowrap"
          >
            <span>Registration QR Code →</span>
          </Link>
        </motion.div>

        {/* Self Registration QR Banner */}
        <div className="bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900/60 rounded-xl p-4 flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5">
            <span className="text-xl">📱</span>
            <div>
              <p className="font-bold text-blue-900 dark:text-blue-200">
                Self-Registration via QR Code
              </p>
              <p className="text-blue-700/80 dark:text-blue-400">
                Instead of typing each student manually, you can have students scan the Department Registration QR. They enter their details, and you confirm them with 1 click.
              </p>
            </div>
          </div>
          <Link
            href="/hod/manage-users"
            className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg transition whitespace-nowrap"
          >
            Open QR
          </Link>
        </div>

        {/* Success Banner */}
        {success && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-green-100 dark:bg-green-900/30 border border-green-300 dark:border-green-700 rounded-xl p-4 flex items-center gap-3"
          >
            <CheckCircle className="w-6 h-6 text-green-600 flex-shrink-0" />
            <div>
              <p className="font-semibold text-green-800 dark:text-green-300">
                Student added and enrolled successfully!
              </p>
              <p className="text-xs text-green-700 dark:text-green-400 mt-0.5">
                Allotted {enrolledSubjectsCount} subjects under {selectedCourse}. Student can now mark attendance using their Roll Number.
              </p>
            </div>
          </motion.div>
        )}

        {/* Registration Form */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800 p-6 sm:p-8"
        >
          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Roll Number Section (Highlighted) */}
            <div className="p-4 bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 rounded-xl space-y-1.5">
              <label className="flex items-center gap-2 text-sm font-bold text-blue-900 dark:text-blue-300">
                <Hash className="w-4 h-4 text-blue-600" />
                Roll Number / Registration Number *
              </label>
              <input
                type="text"
                value={registrationNumber}
                onChange={(e) => setRegistrationNumber(e.target.value)}
                placeholder="e.g. 2024-MCA-01 or CSE-042"
                className="w-full px-4 py-2.5 border border-blue-300 dark:border-blue-700 rounded-lg dark:bg-slate-800 dark:text-white font-mono text-base focus:ring-2 focus:ring-blue-500 bg-white"
                required
              />
              <p className="text-xs text-blue-700 dark:text-blue-400">
                Students will enter this Roll Number when scanning classroom QR codes to mark attendance.
              </p>
            </div>

            {/* Name Fields */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                  First Name *
                </label>
                <input
                  type="text"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="John"
                  className="w-full px-4 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg dark:bg-slate-800 dark:text-white focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                  Last Name *
                </label>
                <input
                  type="text"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="Doe"
                  className="w-full px-4 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg dark:bg-slate-800 dark:text-white focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>
            </div>

            {/* Email & Password */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                  Email Address *
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@university.edu"
                  className="w-full px-4 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg dark:bg-slate-800 dark:text-white focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                  Password
                </label>
                <input
                  type="text"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-4 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg dark:bg-slate-800 dark:text-white focus:ring-2 focus:ring-blue-500"
                />
                <p className="text-xs text-gray-500 mt-1">Default: Demo@123</p>
              </div>
            </div>

            {/* Department & Semester */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                  Department
                </label>
                <input
                  type="text"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  placeholder="e.g. Computer Science"
                  className="w-full px-4 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg dark:bg-slate-800 dark:text-white focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                  Semester
                </label>
                <input
                  type="number"
                  min="1"
                  max="8"
                  value={semester}
                  onChange={(e) => setSemester(Number(e.target.value))}
                  className="w-full px-4 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg dark:bg-slate-800 dark:text-white focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            {/* Course Selection (Allots all subjects in this course!) */}
            <div className="space-y-2 pt-2 border-t border-gray-200 dark:border-gray-700">
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 text-sm font-bold text-gray-900 dark:text-white">
                  <GraduationCap className="w-5 h-5 text-indigo-600" />
                  Select Course (Enrolls into All Subjects) *
                </label>
                <Link
                  href="/hod/courses"
                  className="text-xs text-blue-600 hover:text-blue-700 font-medium"
                >
                  + Manage Courses & Subjects
                </Link>
              </div>

              {courses.length === 0 ? (
                <div className="p-4 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-xl text-xs text-yellow-800 dark:text-yellow-300 space-y-1">
                  <p className="font-semibold">No courses created yet.</p>
                  <p>
                    Go to{" "}
                    <Link href="/hod/courses" className="underline font-bold">
                      Courses & Subjects
                    </Link>{" "}
                    to create a course (e.g. MCA, MIT) first.
                  </p>
                </div>
              ) : (
                <>
                  <select
                    value={selectedCourse}
                    onChange={(e) => setSelectedCourse(e.target.value)}
                    className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-xl dark:bg-slate-800 dark:text-white focus:ring-2 focus:ring-indigo-500 font-medium text-base"
                    required
                  >
                    <option value="">-- Choose Course --</option>
                    {courses.map((c) => (
                      <option key={c.courseName} value={c.courseName}>
                        {c.courseName} ({c.totalSubjects} {c.totalSubjects === 1 ? "Subject" : "Subjects"})
                      </option>
                    ))}
                  </select>

                  {/* Alloted Subjects Preview */}
                  {selectedCourse && courseSubjects.length > 0 && (
                    <div className="p-3.5 bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800 rounded-xl space-y-2">
                      <p className="text-xs font-semibold text-indigo-900 dark:text-indigo-300 flex items-center gap-1.5">
                        <BookOpen className="w-4 h-4 text-indigo-600" />
                        This student will be automatically enrolled in all {courseSubjects.length} subjects:
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {courseSubjects.map((s) => (
                          <span
                            key={s.id}
                            className="text-xs px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 text-indigo-800 dark:text-indigo-200 font-medium border border-indigo-200 dark:border-indigo-800 shadow-sm"
                          >
                            {s.subject} (Sem {s.semester})
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Submit Button */}
            <motion.button
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.99 }}
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-semibold py-3.5 rounded-xl shadow-md transition disabled:opacity-50 disabled:cursor-not-allowed text-base"
            >
              {loading ? (
                "Adding Student & Alloting Subjects..."
              ) : (
                <>
                  <UserPlus className="w-5 h-5" />
                  Add Student & Allot Course Subjects
                </>
              )}
            </motion.button>
          </form>
        </motion.div>
      </div>
    </DashboardLayout>
  );
}
