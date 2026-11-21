"use client";

import { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  User,
  Mail,
  Lock,
  Phone,
  GraduationCap,
  BookOpen,
  Hash,
  Eye,
  EyeOff,
  CheckCircle2,
  Clock,
  ArrowRight,
  Sparkles,
  AlertCircle,
} from "lucide-react";
import axios from "axios";
import toast from "react-hot-toast";

interface CourseOption {
  courseName: string;
  department: string;
  allowedSemesters: number[];
  defaultSemester: number;
  subjectsBySemester: Record<number, string[]>;
}

function StudentRegistrationContent() {
  const searchParams = useSearchParams();
  const preselectedCourse = searchParams.get("course") || "";
  const preselectedDept = searchParams.get("dept") || "";

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [registrationNumber, setRegistrationNumber] = useState("");
  const [phone, setPhone] = useState("");
  const [department, setDepartment] = useState(preselectedDept || "Computer Science");
  const [semester, setSemester] = useState(1);
  const [courseName, setCourseName] = useState(preselectedCourse);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [courseOptions, setCourseOptions] = useState<CourseOption[]>([]);
  const [availableDepartments, setAvailableDepartments] = useState<string[]>([]);
  const [selectedSubjects, setSelectedSubjects] = useState<string[]>([]);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submittedData, setSubmittedData] = useState<any>(null);

  useEffect(() => {
    fetchRegistrationOptions();
  }, []);

  const fetchRegistrationOptions = async () => {
    try {
      const res = await axios.get("/api/register/student");
      if (res.data?.courses && Array.isArray(res.data.courses)) {
        const courses: CourseOption[] = res.data.courses;
        setCourseOptions(courses);

        const initialCourse =
          courses.find((c) => c.courseName === preselectedCourse) ||
          courses.find((c) => c.courseName === "MCA") ||
          courses[0];

        if (initialCourse) {
          setCourseName(initialCourse.courseName);
          // Set to default semester (e.g., 3 for MCA, 5 for FYUGP, 1 for MCA / MIT)
          setSemester(initialCourse.defaultSemester || initialCourse.allowedSemesters[0] || 1);
        }
      }
      if (res.data?.departments && res.data.departments.length > 0) {
        // Filter out "CSE" to ensure only "Computer Science" is shown
        const cleanedDepts = res.data.departments
          .map((d: string) => (d.trim().toUpperCase() === "CSE" ? "Computer Science" : d.trim()))
          .filter((d: string, idx: number, arr: string[]) => d !== "CSE" && arr.indexOf(d) === idx);
        setAvailableDepartments(cleanedDepts.length > 0 ? cleanedDepts : ["Computer Science"]);
        if (!preselectedDept || preselectedDept.toUpperCase() === "CSE") {
          setDepartment("Computer Science");
        }
      }
    } catch (err) {
      console.error("Failed to load registration options:", err);
    }
  };

  const selectedCourseObj = courseOptions.find((c) => c.courseName === courseName);

  // Dynamic allowed semesters based on course
  const allowedSemesters =
    selectedCourseObj?.allowedSemesters ||
    (courseName === "MCA / MIT"
      ? [1]
      : courseName === "FYUGP"
      ? [1, 2, 3, 4, 5, 6, 7, 8]
      : [1, 2, 3, 4]);

  // Subjects strictly for the selected semester
  const currentSemesterSubjects = selectedCourseObj?.subjectsBySemester?.[semester] || [];

  useEffect(() => {
    if (currentSemesterSubjects.length > 0) {
      setSelectedSubjects(currentSemesterSubjects);
    } else {
      setSelectedSubjects([]);
    }
  }, [courseName, semester, courseOptions]);

  const toggleSubject = (subj: string) => {
    setSelectedSubjects((prev) =>
      prev.includes(subj) ? prev.filter((s) => s !== subj) : [...prev, subj]
    );
  };

  const handleSelectAllSubjects = () => {
    setSelectedSubjects(currentSemesterSubjects);
  };

  const handleCourseChange = (newCourse: string) => {
    setCourseName(newCourse);
    const found = courseOptions.find((c) => c.courseName === newCourse);
    if (found) {
      // If current semester is not allowed in new course, or has no subjects, pick default semester
      if (!found.allowedSemesters.includes(semester)) {
        setSemester(found.defaultSemester || found.allowedSemesters[0] || 1);
      } else {
        const subjsInCurrent = found.subjectsBySemester?.[semester] || [];
        if (
          subjsInCurrent.length === 0 &&
          (found.subjectsBySemester?.[found.defaultSemester]?.length ?? 0) > 0
        ) {
          setSemester(found.defaultSemester);
        }
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!firstName.trim() || !lastName.trim()) {
      toast.error("Please enter your full name");
      return;
    }
    if (!registrationNumber.trim()) {
      toast.error("Please enter your University Roll Number / Registration Number");
      return;
    }
    if (!email.trim()) {
      toast.error("Please enter your email address");
      return;
    }
    if (password.length < 6) {
      toast.error("Password must be at least 6 characters");
      return;
    }
    if (password !== confirmPassword) {
      toast.error("Passwords do not match");
      return;
    }

    // Validate that the semester has active subjects
    if (currentSemesterSubjects.length === 0) {
      const activeSem =
        selectedCourseObj?.defaultSemester ||
        allowedSemesters.find(
          (s) => (selectedCourseObj?.subjectsBySemester?.[s]?.length ?? 0) > 0
        );
      toast.error(
        activeSem
          ? `No subjects configured for ${courseName} Semester ${semester}. Please switch to Semester ${activeSem}.`
          : `No subjects configured for ${courseName} Semester ${semester}. Please select a valid semester.`
      );
      return;
    }

    if (selectedSubjects.length === 0) {
      toast.error("Please select at least one subject to enroll in");
      return;
    }

    try {
      setSubmitting(true);
      const payload = {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim().toLowerCase(),
        registrationNumber: registrationNumber.trim(),
        phone: phone.trim() || null,
        department: department.trim(),
        semester: Number(semester),
        courseName: courseName.trim() || "MCA",
        selectedSubjects,
        password,
      };

      const res = await axios.post("/api/register/student", payload);
      setSubmittedData({
        name: `${firstName} ${lastName}`,
        email,
        registrationNumber,
        courseName: courseName.trim() || "MCA",
        semester: Number(semester),
        subjectsCount: selectedSubjects.length,
      });
      setSubmitted(true);
      toast.success(res.data.message || "Registration submitted!");
    } catch (error: any) {
      const msg = error.response?.data?.error || "Registration failed. Please check your details.";
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-3xl shadow-2xl p-6 sm:p-10 border border-gray-100 dark:border-gray-800 text-center space-y-6"
      >
        <div className="w-16 h-16 sm:w-20 sm:h-20 bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400 rounded-3xl flex items-center justify-center mx-auto shadow-inner">
          <Clock className="w-9 h-9 sm:w-11 sm:h-11" />
        </div>

        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 mb-2">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Pending Admin Approval</span>
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-gray-900 dark:text-white">
            Registration Submitted!
          </h2>
          <p className="text-sm text-gray-600 dark:text-gray-400 mt-2 leading-relaxed">
            Welcome, <strong>{submittedData?.name}</strong>! Your academic registration has been safely received.
          </p>
        </div>

        <div className="bg-gray-50 dark:bg-slate-800/60 rounded-2xl p-4 sm:p-5 text-left border border-gray-100 dark:border-gray-800 space-y-2 text-xs sm:text-sm">
          <div className="flex justify-between py-1 border-b border-gray-200/60 dark:border-gray-700/60">
            <span className="text-gray-500">Roll Number:</span>
            <span className="font-mono font-bold text-blue-600 dark:text-blue-400">
              {submittedData?.registrationNumber}
            </span>
          </div>
          <div className="flex justify-between py-1 border-b border-gray-200/60 dark:border-gray-700/60">
            <span className="text-gray-500">Email:</span>
            <span className="font-semibold text-gray-800 dark:text-gray-200">
              {submittedData?.email}
            </span>
          </div>
          <div className="flex justify-between py-1">
            <span className="text-gray-500">Course & Semester:</span>
            <span className="font-semibold text-purple-600 dark:text-purple-400">
              {submittedData?.courseName} — Semester {submittedData?.semester} ({submittedData?.subjectsCount || 0} subjects)
            </span>
          </div>
        </div>

        <div className="bg-blue-50/70 dark:bg-blue-950/30 p-4 rounded-2xl text-xs text-blue-700 dark:text-blue-300 text-left leading-relaxed border border-blue-100 dark:border-blue-900/40">
          <p className="font-bold mb-1 flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-blue-600 dark:text-blue-400 flex-shrink-0" />
            What happens next?
          </p>
          <p>
            The Department Administrator / HOD will review your details and accept your enrollment request. Once confirmed by Admin, your account is activated and you can immediately log in to access your classes and scan attendance.
          </p>
        </div>

        <Link
          href="/login"
          className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold rounded-2xl transition shadow-lg text-sm"
        >
          <span>Go to Login</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      className="w-full max-w-xl bg-white dark:bg-slate-900 rounded-3xl shadow-2xl p-6 sm:p-8 border border-gray-100 dark:border-gray-800"
    >
      {/* Header */}
      <div className="text-center space-y-2 mb-6">
        <div className="flex justify-center mb-2">
          <Image
            src="/iust-logo.png"
            alt="IUST Logo"
            width={140}
            height={70}
            className="object-contain"
            priority
          />
        </div>
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 text-xs font-bold">
          <Sparkles className="w-3.5 h-3.5 text-blue-500" />
          <span>Student Self-Registration Portal</span>
        </div>
        <h1 className="text-xl sm:text-2xl font-extrabold text-gray-900 dark:text-white">
          Enter Your Academic Details
        </h1>
        <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 max-w-md mx-auto">
          Please provide your official information below. Your enrollment will be verified and accepted by the Department Administrator.
        </p>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* First & Last Name */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
              First Name *
            </label>
            <div className="relative">
              <User className="absolute left-3 top-2.5 w-4 h-4 text-gray-400" />
              <input
                type="text"
                required
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="e.g. Munazim"
                className="w-full pl-9 pr-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-xl dark:bg-slate-800 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
              Last Name *
            </label>
            <div className="relative">
              <User className="absolute left-3 top-2.5 w-4 h-4 text-gray-400" />
              <input
                type="text"
                required
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="e.g. Ashraf"
                className="w-full pl-9 pr-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-xl dark:bg-slate-800 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Roll Number & Email */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
              University Roll Number / Reg No *
            </label>
            <div className="relative">
              <Hash className="absolute left-3 top-2.5 w-4 h-4 text-gray-400" />
              <input
                type="text"
                required
                value={registrationNumber}
                onChange={(e) => setRegistrationNumber(e.target.value)}
                placeholder="e.g. MCA-2024-001"
                className="w-full pl-9 pr-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-xl dark:bg-slate-800 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none font-mono font-bold"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
              Email Address *
            </label>
            <div className="relative">
              <Mail className="absolute left-3 top-2.5 w-4 h-4 text-gray-400" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="student@iust.ac.in"
                className="w-full pl-9 pr-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-xl dark:bg-slate-800 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Phone & Department */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
              Phone Number
            </label>
            <div className="relative">
              <Phone className="absolute left-3 top-2.5 w-4 h-4 text-gray-400" />
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 9999999999"
                className="w-full pl-9 pr-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-xl dark:bg-slate-800 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
              Department
            </label>
            <div className="relative">
              <GraduationCap className="absolute left-3 top-2.5 w-4 h-4 text-gray-400" />
              {availableDepartments.length > 0 ? (
                <select
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-xl dark:bg-slate-800 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                >
                  {availableDepartments.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  placeholder="Computer Science"
                  className="w-full pl-9 pr-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-xl dark:bg-slate-800 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              )}
            </div>
          </div>
        </div>

        {/* Course & Semester Selection */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
              Course / Program to Enroll In *
            </label>
            <div className="relative">
              <BookOpen className="absolute left-3 top-2.5 w-4 h-4 text-gray-400" />
              <select
                value={courseName}
                onChange={(e) => handleCourseChange(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-xl dark:bg-slate-800 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none font-semibold"
              >
                {courseOptions.length === 0 ? (
                  <>
                    <option value="MCA">MCA (4 Semesters)</option>
                    <option value="MIT">MIT (4 Semesters)</option>
                    <option value="FYUGP">FYUGP (8 Semesters)</option>
                    <option value="MCA / MIT">MCA / MIT (1 Semester)</option>
                  </>
                ) : (
                  courseOptions.map((c) => (
                    <option key={c.courseName} value={c.courseName}>
                      {c.courseName} ({c.allowedSemesters.length} {c.allowedSemesters.length === 1 ? "Semester" : "Semesters"})
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
              Semester *
            </label>
            <select
              value={semester}
              onChange={(e) => setSemester(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-xl dark:bg-slate-800 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none font-semibold"
            >
              {allowedSemesters.map((s) => {
                const subCount = selectedCourseObj?.subjectsBySemester?.[s]?.length || 0;
                return (
                  <option key={s} value={s}>
                    Sem {s} {subCount > 0 ? `(${subCount} subjects)` : `(No subjects)`}
                  </option>
                );
              })}
            </select>
          </div>
        </div>

        {/* Dynamic Semester-Filtered Subjects Preview with Selectable Chips */}
        {currentSemesterSubjects.length > 0 ? (
          <div className="bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-900/50 rounded-2xl p-4 text-xs space-y-2.5">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <p className="font-bold text-blue-900 dark:text-blue-200 flex items-center gap-1.5 text-xs">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
                <span>
                  Subjects for {courseName} — Semester {semester} ({selectedSubjects.length} of {currentSemesterSubjects.length} selected):
                </span>
              </p>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleSelectAllSubjects}
                  className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-100 hover:bg-blue-200 text-blue-700 dark:bg-blue-900 dark:hover:bg-blue-800 dark:text-blue-300 transition"
                >
                  Select All
                </button>
              </div>
            </div>

            <p className="text-[11px] text-gray-500 dark:text-gray-400">
              Click any subject to toggle enrollment. If you are taking only one subject, select only that specific subject:
            </p>

            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {currentSemesterSubjects.map((subj, idx) => {
                const isSelected = selectedSubjects.includes(subj);
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => toggleSubject(subj)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all border ${
                      isSelected
                        ? "bg-blue-600 text-white border-blue-600 shadow-sm"
                        : "bg-white dark:bg-slate-800 text-gray-500 dark:text-gray-400 border-gray-200 dark:border-gray-700 hover:border-blue-400"
                    }`}
                  >
                    <span
                      className={`w-3.5 h-3.5 rounded-full flex items-center justify-center text-[10px] ${
                        isSelected ? "bg-white text-blue-600 font-bold" : "border border-gray-300"
                      }`}
                    >
                      {isSelected ? "✓" : ""}
                    </span>
                    <span>{subj}</span>
                  </button>
                );
              })}
            </div>

            <p className="text-[10px] text-blue-700/80 dark:text-blue-300/80 italic pt-1 border-t border-blue-100 dark:border-blue-900/40">
              * Only the {selectedSubjects.length} selected {selectedSubjects.length === 1 ? "subject" : "subjects"} will be assigned to your student account upon confirmation.
            </p>
          </div>
        ) : (
          <div className="bg-amber-50/90 dark:bg-amber-950/30 border border-amber-300/80 dark:border-amber-800/60 rounded-2xl p-3.5 text-xs space-y-2">
            <div className="flex items-start gap-2.5">
              <div className="w-6 h-6 rounded-lg bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300 flex items-center justify-center flex-shrink-0 mt-0.5">
                <AlertCircle className="w-4 h-4" />
              </div>
              <div className="space-y-1">
                <p className="font-bold text-amber-900 dark:text-amber-200 text-xs">
                  Not a valid semester with subjects: {courseName} — Semester {semester}
                </p>
                <p className="text-amber-800/90 dark:text-amber-300/90 text-[11px] leading-relaxed">
                  There are currently no active subjects or timetable configured for Semester {semester} of {courseName}. Please choose a semester with active subjects to complete registration.
                </p>
                {selectedCourseObj?.defaultSemester &&
                  selectedCourseObj.defaultSemester !== semester &&
                  (selectedCourseObj.subjectsBySemester?.[selectedCourseObj.defaultSemester]?.length ?? 0) > 0 && (
                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={() => setSemester(selectedCourseObj.defaultSemester)}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs transition shadow-sm"
                      >
                        <span>
                          Switch to Semester {selectedCourseObj.defaultSemester} (
                          {selectedCourseObj.subjectsBySemester[selectedCourseObj.defaultSemester]?.length} subjects available)
                        </span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
              </div>
            </div>
          </div>
        )}

        {/* Passwords */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
              Create Password *
            </label>
            <div className="relative">
              <Lock className="absolute left-3 top-2.5 w-4 h-4 text-gray-400" />
              <input
                type={showPassword ? "text" : "password"}
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="w-full pl-9 pr-9 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-xl dark:bg-slate-800 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none font-mono"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-2.5 text-gray-400 hover:text-gray-600"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
              Confirm Password *
            </label>
            <div className="relative">
              <Lock className="absolute left-3 top-2.5 w-4 h-4 text-gray-400" />
              <input
                type={showPassword ? "text" : "password"}
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                className="w-full pl-9 pr-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-xl dark:bg-slate-800 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none font-mono"
              />
            </div>
          </div>
        </div>

        {/* Submit Button */}
        <button
          type="submit"
          disabled={submitting || currentSemesterSubjects.length === 0}
          className="w-full mt-2 py-3 px-4 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold rounded-2xl transition shadow-lg flex items-center justify-center gap-2 disabled:opacity-50 text-sm"
        >
          {submitting ? (
            <>
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              <span>Submitting Details for Approval...</span>
            </>
          ) : (
            <>
              <span>Submit Registration for Admin Approval</span>
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>

        {/* Bottom Login Link */}
        <div className="pt-2 text-center text-xs text-gray-500 dark:text-gray-400">
          Already registered and approved?{" "}
          <Link href="/login" className="text-blue-600 hover:text-blue-700 dark:text-blue-400 font-bold underline">
            Log in here
          </Link>
        </div>

        {/* Developed By Footer */}
        <div className="pt-3 border-t border-gray-100 dark:border-gray-800 text-center">
          <p className="text-[10px] tracking-wider uppercase font-semibold text-gray-400 dark:text-gray-500">
            Developed By <span className="text-gray-600 dark:text-gray-300 font-bold">Munazim Ashraf Bhat</span>
          </p>
        </div>
      </form>
    </motion.div>
  );
}

export default function StudentRegistrationPage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-700 via-indigo-700 to-purple-800 flex items-center justify-center p-3 sm:p-6">
      <Suspense
        fallback={
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-8 shadow-2xl text-center text-gray-500">
            <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
            Loading registration portal...
          </div>
        }
      >
        <StudentRegistrationContent />
      </Suspense>
    </div>
  );
}
