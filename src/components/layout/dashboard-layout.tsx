"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { useSession, signOut } from "next-auth/react";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  Menu,
  X,
  Home,
  Users,
  FileText,
  LogOut,
  Sun,
  Moon,
  Clock,
  BookOpen,
  UserPlus,
  User,
  Upload,
  Calendar,
  UserCheck,
  QrCode,
  HelpCircle,
} from "lucide-react";
import { useTheme } from "next-themes";
import toast from "react-hot-toast";

interface DashboardLayoutProps {
  children: React.ReactNode;
}

export default function DashboardLayout({ children }: DashboardLayoutProps) {
  const { data: session } = useSession();
  const pathname = usePathname();
  const { theme, setTheme } = useTheme();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Close mobile sidebar on route change
  useEffect(() => {
    setSidebarOpen(false);
  }, [pathname]);

  const userRole = (session?.user as any)?.role;

  // Sidebar navigation items based on role
  const getNavItems = () => {
    const baseItems = [
      { label: "Dashboard", href: "/dashboard", icon: Home },
      { label: "Class Timetable", href: "/timetable", icon: Calendar },
    ];

    const roleItems: Record<string, any[]> = {
      HOD: [
        { label: "Student Approvals", href: "/hod/manage-users?tab=pending", icon: UserCheck },
        { label: "Student Registration QR", href: "/hod/manage-users?tab=qr", icon: QrCode },
        { label: "Manage Users", href: "/hod/manage-users", icon: Users },
        { label: "Question Bank", href: "/questions", icon: HelpCircle },
        { label: "Courses & Subjects", href: "/hod/courses", icon: BookOpen },
        { label: "Manage Classes", href: "/hod/manage-classes", icon: BookOpen },
        { label: "Bulk Import", href: "/hod/bulk-import", icon: Upload },
        { label: "Attendance Reports", href: "/teacher/reports", icon: FileText },
      ],
      ADMIN: [
        { label: "Student Approvals", href: "/hod/manage-users?tab=pending", icon: UserCheck },
        { label: "Student Registration QR", href: "/hod/manage-users?tab=qr", icon: QrCode },
        { label: "Manage Users & Allotments", href: "/hod/manage-users", icon: Users },
        { label: "Question Bank", href: "/questions", icon: HelpCircle },
        { label: "Courses & Subjects", href: "/hod/courses", icon: BookOpen },
        { label: "Manage Classes", href: "/hod/manage-classes", icon: BookOpen },
        { label: "Add Teacher", href: "/hod/add-teacher", icon: UserPlus },
        { label: "Add Student", href: "/hod/add-student", icon: Users },
        { label: "Attendance Reports", href: "/teacher/reports", icon: FileText },
        { label: "Bulk Import", href: "/hod/bulk-import", icon: Upload },
      ],
      TEACHER: [
        { label: "Take Attendance", href: "/teacher/attendance", icon: Clock },
        { label: "Question Bank", href: "/questions", icon: HelpCircle },
        { label: "Classes", href: "/teacher/classes", icon: BookOpen },
        { label: "Students", href: "/teacher/students", icon: Users },
        { label: "Reports", href: "/teacher/reports", icon: FileText },
      ],
      STUDENT: [
        { label: "Scan Attendance", href: "/student/attendance", icon: Clock },
        { label: "My Classes & Allotment", href: "/student/classes", icon: BookOpen },
        { label: "Question Bank", href: "/questions", icon: HelpCircle },
      ],
    };

    return [
      ...baseItems,
      ...(roleItems[userRole] || []),
      { label: "My Profile", href: "/profile", icon: User },
    ];
  };

  // Mobile Bottom Navigation Bar shortcuts (phone-friendly)
  const getMobileBottomNav = () => {
    if (userRole === "STUDENT") {
      return [
        { label: "Home", href: "/dashboard", icon: Home },
        { label: "My Classes", href: "/student/classes", icon: BookOpen },
        { label: "Questions", href: "/questions", icon: HelpCircle },
        { label: "Scan QR", href: "/student/attendance", icon: Clock },
        { label: "Profile", href: "/profile", icon: User },
      ];
    }

    if (userRole === "TEACHER") {
      return [
        { label: "Home", href: "/dashboard", icon: Home },
        { label: "Timetable", href: "/timetable", icon: Calendar },
        { label: "Attendance", href: "/teacher/attendance", icon: Clock },
        { label: "Classes", href: "/teacher/classes", icon: BookOpen },
        { label: "Profile", href: "/profile", icon: User },
      ];
    }

    // ADMIN or HOD
    return [
      { label: "Home", href: "/dashboard", icon: Home },
      { label: "Users", href: "/hod/manage-users", icon: Users },
      { label: "Approvals", href: "/hod/manage-users?tab=pending", icon: UserCheck },
      { label: "Timetable", href: "/timetable", icon: Calendar },
      { label: "Profile", href: "/profile", icon: User },
    ];
  };

  const navItems = getNavItems();
  const mobileBottomItems = getMobileBottomNav();

  const isActive = (href?: string) => href && pathname === href;

  const handleLogout = async () => {
    if (typeof window !== "undefined") {
      localStorage.removeItem("remember_me");
    }
    await signOut({ redirect: true, callbackUrl: "/login" });
    toast.success("Logged out successfully");
  };

  return (
    <div className="flex h-[100dvh] min-h-[100dvh] max-h-[100dvh] bg-gray-50 dark:bg-slate-950 overflow-hidden font-sans">
      {/* Mobile Drawer Backdrop */}
      <AnimatePresence>
        {sidebarOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 md:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* Sidebar Drawer (Mobile & Desktop) */}
      <aside
        className={`
          fixed inset-y-0 left-0 z-50 transform
          ${sidebarOpen ? "translate-x-0 w-72" : "-translate-x-full w-72"}
          md:relative md:translate-x-0 ${sidebarOpen ? "md:w-64" : "md:w-20"}
          bg-white dark:bg-slate-900 border-r border-gray-200 dark:border-gray-800 shadow-xl md:shadow-none transition-all duration-300 flex flex-col
        `}
      >
        {/* Brand Header */}
        <div className="p-4 md:p-5 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between">
          <Link
            href="/dashboard"
            onClick={() => setSidebarOpen(false)}
            className="flex items-center gap-3 group"
          >
            <div className="w-10 h-10 bg-white dark:bg-slate-800 rounded-xl p-1 flex items-center justify-center flex-shrink-0 shadow-sm border border-gray-200 dark:border-gray-700">
              <Image
                src="/iust-logo.png"
                alt="IUST Logo"
                width={36}
                height={36}
                className="object-contain max-h-8 max-w-8"
              />
            </div>
            {sidebarOpen && (
              <div className="leading-tight">
                <span className="font-extrabold text-base text-gray-900 dark:text-white block">
                  IUST CS
                </span>
                <span className="text-[10px] text-gray-500 uppercase tracking-wider block">
                  Attendance Portal
                </span>
              </div>
            )}
          </Link>
          <button
            className="md:hidden text-gray-500 hover:text-gray-900 dark:hover:text-white p-1"
            onClick={() => setSidebarOpen(false)}
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 p-3 md:p-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-3 px-3.5 py-3 rounded-xl transition text-sm font-medium ${
                  active
                    ? "bg-blue-600 text-white shadow-sm shadow-blue-500/20"
                    : "text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-slate-800"
                }`}
              >
                <Icon className={`w-5 h-5 flex-shrink-0 ${active ? "text-white" : "text-gray-500"}`} />
                {sidebarOpen && <span>{item.label}</span>}
              </Link>
            );
          })}
        </nav>

        {/* Sidebar Footer Controls */}
        <div className="p-3 md:p-4 border-t border-gray-200 dark:border-gray-800 space-y-1">
          <Link
            href="/profile"
            onClick={() => setSidebarOpen(false)}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-xl transition text-sm font-medium"
          >
            <User className="w-5 h-5 text-blue-600" />
            {sidebarOpen && <span>My Profile</span>}
          </Link>

          <button
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-xl transition text-sm font-medium"
          >
            {theme === "dark" ? (
              <Sun className="w-5 h-5 text-amber-500" />
            ) : (
              <Moon className="w-5 h-5 text-indigo-500" />
            )}
            {sidebarOpen && <span>{theme === "dark" ? "Light Mode" : "Dark Mode"}</span>}
          </button>

          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-xl transition text-sm font-medium"
          >
            <LogOut className="w-5 h-5" />
            {sidebarOpen && <span>Logout</span>}
          </button>

          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="hidden md:flex w-full items-center gap-3 px-3.5 py-2.5 text-gray-500 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-xl transition text-sm font-medium"
          >
            {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            {sidebarOpen && <span>Collapse</span>}
          </button>
        </div>
      </aside>

      {/* Main App Content Viewport */}
      <div className="flex-1 flex flex-col overflow-hidden w-full relative min-w-0">
        {/* Mobile & Desktop Top Bar - PERMANENTLY STATIC PINNED TO TOP */}
        <header className="sticky top-0 z-40 shrink-0 backdrop-blur-xl bg-white/90 dark:bg-slate-900/90 border-b border-gray-200/80 dark:border-gray-800/80 px-3.5 sm:px-6 py-2.5 sm:py-3 flex items-center justify-between shadow-xs transition-colors duration-200">
          {/* Subtle animated glowing gradient line at the bottom of the header */}
          <div className="absolute bottom-0 left-0 right-0 h-[1.5px] bg-gradient-to-r from-blue-500/0 via-blue-500/50 to-purple-500/0 pointer-events-none" />

          <div className="flex items-center gap-2.5">
            <motion.button
              whileHover={{ scale: 1.08 }}
              whileTap={{ scale: 0.92 }}
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="p-2 -ml-1 text-gray-700 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white rounded-xl hover:bg-gray-100 dark:hover:bg-slate-800 transition active:bg-gray-200"
              aria-label="Open Navigation Menu"
            >
              <Menu className="w-5 h-5 sm:w-6 sm:h-6" />
            </motion.button>
            <div className="flex items-center gap-2">
              <span className="font-extrabold tracking-tight text-gray-900 dark:text-white text-base md:text-lg">
                IUST CS
              </span>
              <motion.span
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-xs"
              >
                {userRole}
              </motion.span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {/* Quick Dark Mode Toggle with Smooth 360 Spin Spring Animation */}
            <motion.button
              whileHover={{ scale: 1.1, rotate: 15 }}
              whileTap={{ scale: 0.9, rotate: -25 }}
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              className="p-2 text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white rounded-xl hover:bg-gray-100 dark:hover:bg-slate-800 transition flex items-center justify-center relative overflow-hidden"
              aria-label="Toggle Theme"
            >
              <AnimatePresence mode="wait" initial={false}>
                {theme === "dark" ? (
                  <motion.div
                    key="sun"
                    initial={{ rotate: -90, scale: 0.5, opacity: 0 }}
                    animate={{ rotate: 0, scale: 1, opacity: 1 }}
                    exit={{ rotate: 90, scale: 0.5, opacity: 0 }}
                    transition={{ duration: 0.25 }}
                  >
                    <Sun className="w-5 h-5 text-amber-500 drop-shadow-[0_0_8px_rgba(245,158,11,0.5)]" />
                  </motion.div>
                ) : (
                  <motion.div
                    key="moon"
                    initial={{ rotate: 90, scale: 0.5, opacity: 0 }}
                    animate={{ rotate: 0, scale: 1, opacity: 1 }}
                    exit={{ rotate: -90, scale: 0.5, opacity: 0 }}
                    transition={{ duration: 0.25 }}
                  >
                    <Moon className="w-5 h-5 text-indigo-600 drop-shadow-[0_0_8px_rgba(79,70,229,0.3)]" />
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.button>

            {/* Profile Avatar & Info Link directly to /profile with Glowing Active Ring */}
            <Link
              href="/profile"
              className="flex items-center gap-2 group"
              title="Go to My Profile"
            >
              <motion.div
                whileHover={{ scale: 1.08 }}
                whileTap={{ scale: 0.94 }}
                className="relative rounded-full ring-2 ring-transparent group-hover:ring-blue-500/60 transition-all duration-300"
              >
                <img
                  src={
                    (session?.user as any)?.avatar ||
                    `https://ui-avatars.com/api/?name=${encodeURIComponent(
                      session?.user?.name || "User"
                    )}&background=2563EB&color=fff`
                  }
                  alt={session?.user?.name || "User"}
                  className="w-8 h-8 sm:w-9 sm:h-9 rounded-full border border-gray-200 dark:border-gray-700 object-cover shadow-sm"
                />
                <span className="w-2.5 h-2.5 bg-emerald-500 ring-2 ring-white dark:ring-slate-900 rounded-full absolute bottom-0 right-0 animate-pulse" />
              </motion.div>
              <span className="hidden md:inline-block text-xs font-bold text-gray-800 dark:text-gray-200 max-w-[120px] truncate group-hover:text-blue-600 dark:group-hover:text-blue-400 transition">
                {session?.user?.name}
              </span>
            </Link>
          </div>
        </header>

        {/* Scrollable Page Body with padding-bottom for mobile bottom bar */}
        <main className="flex-1 overflow-y-auto overscroll-contain flex flex-col justify-between">
          <div className="p-3.5 sm:p-5 md:p-6 pb-6 max-w-7xl mx-auto w-full flex-1">
            {children}
          </div>

          {/* Footer watermark */}
          <footer className="w-full py-2.5 pb-20 md:pb-3 text-center border-t border-gray-100 dark:border-gray-800/60 bg-transparent">
            <p className="text-[10px] tracking-wider uppercase font-semibold text-gray-400 dark:text-gray-500">
              Developed By <span className="text-gray-600 dark:text-gray-300 font-bold">Munazim Ashraf Bhat</span>
            </p>
          </footer>
        </main>

        {/* MOBILE BOTTOM NAVIGATION BAR (Fixed at bottom on phones) */}
        <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-lg border-t border-gray-200 dark:border-gray-800 px-2 py-1.5 flex items-center justify-around shadow-lg">
          {mobileBottomItems.map((item, idx) => {
            const Icon = item.icon;
            const active = isActive(item.href);

            return (
              <Link
                key={idx}
                href={item.href || "#"}
                className={`flex flex-col items-center justify-center flex-1 py-1 transition ${
                  active
                    ? "text-blue-600 dark:text-blue-400 font-bold"
                    : "text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white"
                }`}
              >
                <div
                  className={`p-1 rounded-xl transition ${
                    active ? "bg-blue-50 dark:bg-blue-950/50" : ""
                  }`}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <span className="text-[10px] font-semibold mt-0.5">{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
