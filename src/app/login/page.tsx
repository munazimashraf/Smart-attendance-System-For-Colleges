"use client";

import { Suspense, useState, useEffect } from "react";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { motion } from "framer-motion";
import toast from "react-hot-toast";
import { User, Lock, ArrowRight, Clock } from "lucide-react";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [isInactivityLogout, setIsInactivityLogout] = useState(false);

  useEffect(() => {
    if (searchParams.get("reason") === "inactivity") {
      setIsInactivityLogout(true);
    }
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("remember_me");
      if (saved === "true") {
        setRememberMe(true);
      }
    }
  }, [searchParams]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const result = await signIn("credentials", {
        email,
        password,
        redirect: false,
      });

      if (result?.error) {
        let msg = result.error;
        if (msg.includes("PENDING_APPROVAL")) {
          msg = "Your registration is pending approval by the Department Admin / HOD. Please wait for confirmation.";
        }
        setError(msg);
        toast.error(msg);
      } else if (result?.ok) {
        if (typeof window !== "undefined") {
          localStorage.setItem("remember_me", rememberMe ? "true" : "false");
        }
        toast.success("Login successful!");
        router.push("/dashboard");
      }
    } catch (err: any) {
      const message = err?.message || "An error occurred during login";
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-600 via-blue-500 to-purple-600 flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.4 }}
        className="w-full max-w-md"
      >
        <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl p-8 space-y-8">
          {/* Header */}
          <div className="text-center space-y-3">
            {/* IUST Logo */}
            <div className="flex justify-center">
              <Image
                src="/iust-logo.png"
                alt="IUST Logo"
                width={180}
                height={93}
                className="object-contain"
                priority
              />
            </div>
            <div>
              <h1 className="text-xl font-bold text-gray-900 dark:text-white leading-tight">
                Computer Science Department
              </h1>
              <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                Islamic University of Science and Technology
              </p>
              <p className="text-xs text-blue-600 dark:text-blue-400 mt-2 font-medium">
                Attendance Management System
              </p>
            </div>
          </div>

          {/* Inactivity Logout Notice */}
          {isInactivityLogout && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300 rounded-xl text-xs font-medium flex items-center gap-2"
            >
              <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              <span>You were automatically logged out after 3 minutes of inactivity.</span>
            </motion.div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Email Field */}
            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                Email Address
              </label>
              <motion.div
                whileFocus={{ scale: 1.02 }}
                className="relative"
              >
                <User className="absolute left-3 top-3 w-5 h-5 text-gray-400" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  required
                  className="w-full pl-10 pr-4 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-slate-800 dark:text-white transition"
                />
              </motion.div>
            </div>

            {/* Password Field */}
            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                Password
              </label>
              <motion.div
                whileFocus={{ scale: 1.02 }}
                className="relative"
              >
                <Lock className="absolute left-3 top-3 w-5 h-5 text-gray-400" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  className="w-full pl-10 pr-4 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-slate-800 dark:text-white transition"
                />
              </motion.div>
            </div>

            {/* Error Message */}
            {error && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="p-3 bg-red-100 border border-red-400 text-red-700 dark:bg-red-900 dark:text-red-200 rounded-lg text-sm"
              >
                {error}
              </motion.div>
            )}

            {/* Remember Me Checkbox & Forgot Password Link */}
            <div className="flex items-center justify-between text-xs sm:text-sm">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  id="rememberMe"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-4 h-4 text-blue-600 rounded border-gray-300 dark:border-gray-600 focus:ring-blue-500 cursor-pointer"
                />
                <span className="text-gray-700 dark:text-gray-300 font-medium">
                  Remember Me
                </span>
              </label>

              <Link
                href="/forgot-password"
                className="text-xs sm:text-sm text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 font-medium"
              >
                Forgot password?
              </Link>
            </div>

            {/* Submit Button */}
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              type="submit"
              disabled={loading}
              className="w-full bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white font-semibold py-2.5 rounded-lg transition flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? "Logging in..." : "Login"}
              {!loading && <ArrowRight className="w-4 h-4" />}
            </motion.button>

            {/* Student Registration Link */}
            <div className="pt-2 text-center text-xs text-gray-500 dark:text-gray-400">
              New student?{" "}
              <Link
                href="/register/student"
                className="text-blue-600 hover:text-blue-700 dark:text-blue-400 font-bold underline"
              >
                Scan Department QR or Register Here
              </Link>
            </div>

            {/* Developed By Footer */}
            <div className="pt-3 border-t border-gray-100 dark:border-gray-800 text-center">
              <p className="text-[10px] tracking-wider uppercase font-semibold text-gray-400 dark:text-gray-500">
                Developed By <span className="text-gray-600 dark:text-gray-300 font-bold">Munazim Ashraf Bhat</span>
              </p>
            </div>
          </form>
        </div>
      </motion.div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-gradient-to-br from-blue-600 via-blue-500 to-purple-600 flex items-center justify-center" />}>
      <LoginForm />
    </Suspense>
  );
}
