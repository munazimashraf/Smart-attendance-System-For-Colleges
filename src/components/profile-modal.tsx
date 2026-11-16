"use client";

import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  Upload,
  Mail,
  Briefcase,
  BookOpen,
  LogOut,
  Hash,
  KeyRound,
  Eye,
  EyeOff,
  Loader,
  UserCheck,
} from "lucide-react";
import { useSession, signOut } from "next-auth/react";
import axios from "axios";
import toast from "react-hot-toast";

interface ProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function ProfileModal({ isOpen, onClose }: ProfileModalProps) {
  const { data: session } = useSession();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const [profileData, setProfileData] = useState<any>(null);
  const [showPasswordSection, setShowPasswordSection] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);

  const user = session?.user as any;
  const userRole = profileData?.role || user?.role;
  const userDepartment = profileData?.department || user?.department;
  const rollNumber = profileData?.registrationNumber || user?.registrationNumber;

  const defaultAvatar = `https://ui-avatars.com/api/?name=${encodeURIComponent(
    user?.name || "User"
  )}&background=2563EB&color=fff`;
  const [avatarUrl, setAvatarUrl] = useState(user?.avatar || defaultAvatar);

  useEffect(() => {
    if (isOpen) {
      fetchProfile();
    }
  }, [isOpen]);

  const fetchProfile = async () => {
    try {
      const res = await axios.get("/api/auth/profile");
      setProfileData(res.data);
      if (res.data.avatar) setAvatarUrl(res.data.avatar);
    } catch {
      // Keep session fallback
    }
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      toast.error("File size must be less than 5MB");
      return;
    }

    if (!file.type.startsWith("image/")) {
      toast.error("Please select an image file");
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await axios.post("/api/upload-avatar", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      setAvatarUrl(response.data.url);
      toast.success("Profile picture updated successfully!");
    } catch (error) {
      console.error("Upload error:", error);
      toast.error("Failed to upload profile picture");
    } finally {
      setUploading(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!newPassword || newPassword.length < 6) {
      toast.error("New password must be at least 6 characters");
      return;
    }

    if (newPassword !== confirmPassword) {
      toast.error("New password and confirm password do not match");
      return;
    }

    setChangingPassword(true);
    try {
      const res = await axios.put("/api/auth/profile", {
        currentPassword: currentPassword || undefined,
        newPassword,
      });

      toast.success(res.data.message || "Password changed successfully!");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setShowPasswordSection(false);
    } catch (err: any) {
      const msg = err?.response?.data?.error || "Failed to change password";
      toast.error(msg);
    } finally {
      setChangingPassword(false);
    }
  };

  const handleLogout = async () => {
    onClose();
    if (typeof window !== "undefined") {
      localStorage.removeItem("remember_me");
    }
    await signOut({ redirect: true, callbackUrl: "/login" });
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto overscroll-contain">
          {/* Full Screen Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity"
            aria-hidden="true"
          />

          {/* Centering Wrapper: Responsive for Phone, Tablet & Laptop */}
          <div className="flex min-h-full items-center justify-center p-3 sm:p-4 md:p-6 text-center">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="relative w-full max-w-sm sm:max-w-md transform overflow-hidden rounded-2xl sm:rounded-3xl bg-white dark:bg-slate-900 text-left shadow-2xl border border-gray-200 dark:border-gray-800 my-auto"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div className="flex items-center justify-between p-4 sm:p-5 border-b border-gray-200 dark:border-gray-800 sticky top-0 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md z-10">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full bg-blue-100 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                    <UserCheck className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white leading-tight">
                      My Profile
                    </h2>
                    <p className="text-[11px] text-gray-500">IUST CS Attendance Portal</p>
                  </div>
                </div>

                <button
                  onClick={onClose}
                  className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-800 transition"
                  aria-label="Close"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Scrollable Content Body */}
              <div className="p-4 sm:p-6 space-y-4 sm:space-y-5 max-h-[80vh] overflow-y-auto">
                {/* Avatar Section */}
                <div className="flex flex-col items-center gap-2 pt-1">
                  <div className="relative">
                    <img
                      src={avatarUrl}
                      alt={user?.name || "Profile"}
                      className="w-20 h-20 sm:w-24 sm:h-24 rounded-full object-cover border-4 border-blue-100 dark:border-blue-950 shadow-md"
                    />
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleFileSelect}
                      className="hidden"
                    />
                    <button
                      onClick={() => fileInputRef.current?.click()}
                      disabled={uploading}
                      className="absolute bottom-0 right-0 p-2 bg-blue-600 hover:bg-blue-700 text-white rounded-full shadow-lg disabled:opacity-50 transition"
                      title="Upload photo"
                    >
                      <Upload className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="text-center mt-1">
                    <h3 className="font-extrabold text-gray-900 dark:text-white text-base sm:text-lg">
                      {profileData?.firstName
                        ? `${profileData.firstName} ${profileData.lastName}`
                        : user?.name}
                    </h3>
                    <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 mt-0.5">
                      {userRole}
                    </span>
                  </div>
                </div>

                {/* Details Card */}
                <div className="bg-slate-50 dark:bg-slate-800/60 rounded-2xl p-3.5 sm:p-4 space-y-3 border border-gray-100 dark:border-gray-800 text-xs sm:text-sm">
                  {/* Roll Number (for Students) */}
                  {rollNumber && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-gray-500 dark:text-gray-400 flex items-center gap-1.5 font-semibold uppercase text-[11px] tracking-wide flex-shrink-0">
                        <Hash className="w-3.5 h-3.5 text-blue-600" />
                        Roll Number
                      </span>
                      <span className="font-mono font-bold text-blue-700 dark:text-blue-300 px-2 py-0.5 rounded-md bg-blue-100 dark:bg-blue-950/70 text-xs">
                        {rollNumber}
                      </span>
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-gray-500 dark:text-gray-400 flex items-center gap-1.5 font-semibold uppercase text-[11px] tracking-wide flex-shrink-0">
                      <Mail className="w-3.5 h-3.5 text-gray-400" />
                      Email
                    </span>
                    <span className="text-gray-900 dark:text-gray-200 font-medium text-xs break-all text-right">
                      {profileData?.email || user?.email}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-gray-500 dark:text-gray-400 flex items-center gap-1.5 font-semibold uppercase text-[11px] tracking-wide flex-shrink-0">
                      <Briefcase className="w-3.5 h-3.5 text-gray-400" />
                      Role
                    </span>
                    <span className="text-gray-900 dark:text-gray-200 font-medium text-xs">
                      {userRole}
                    </span>
                  </div>

                  {userDepartment && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-gray-500 dark:text-gray-400 flex items-center gap-1.5 font-semibold uppercase text-[11px] tracking-wide flex-shrink-0">
                        <BookOpen className="w-3.5 h-3.5 text-gray-400" />
                        Department
                      </span>
                      <span className="text-gray-900 dark:text-gray-200 font-medium text-xs text-right truncate max-w-[180px]">
                        {userDepartment}
                      </span>
                    </div>
                  )}
                </div>

                {/* Change Password Accordion */}
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => setShowPasswordSection(!showPasswordSection)}
                    className="w-full flex items-center justify-between p-3 rounded-xl border border-blue-200 dark:border-blue-900/50 bg-blue-50/50 dark:bg-blue-950/20 text-blue-700 dark:text-blue-300 font-medium text-xs sm:text-sm transition hover:bg-blue-50 dark:hover:bg-blue-950/40"
                  >
                    <span className="flex items-center gap-2">
                      <KeyRound className="w-4 h-4 text-blue-600" />
                      Change Password
                    </span>
                    <span className="text-xs font-bold text-blue-600 dark:text-blue-400">
                      {showPasswordSection ? "Cancel" : "Change"}
                    </span>
                  </button>

                  <AnimatePresence>
                    {showPasswordSection && (
                      <motion.form
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        onSubmit={handleChangePassword}
                        className="mt-3 p-3.5 sm:p-4 bg-gray-50 dark:bg-slate-800 rounded-xl border border-gray-200 dark:border-gray-700 space-y-3 text-left"
                      >
                        <div>
                          <label className="block text-[11px] font-semibold text-gray-600 dark:text-gray-300 mb-1">
                            Current Password (Optional)
                          </label>
                          <input
                            type="password"
                            value={currentPassword}
                            onChange={(e) => setCurrentPassword(e.target.value)}
                            placeholder="••••••••"
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm dark:bg-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-gray-600 dark:text-gray-300 mb-1">
                            New Password * (Min 6 characters)
                          </label>
                          <div className="relative">
                            <input
                              type={showNewPassword ? "text" : "password"}
                              value={newPassword}
                              onChange={(e) => setNewPassword(e.target.value)}
                              placeholder="Enter new password"
                              required
                              minLength={6}
                              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm dark:bg-slate-900 dark:text-white pr-9 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => setShowNewPassword(!showNewPassword)}
                              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-1"
                            >
                              {showNewPassword ? (
                                <EyeOff className="w-4 h-4" />
                              ) : (
                                <Eye className="w-4 h-4" />
                              )}
                            </button>
                          </div>
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-gray-600 dark:text-gray-300 mb-1">
                            Confirm New Password *
                          </label>
                          <input
                            type="password"
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            placeholder="Re-enter new password"
                            required
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm dark:bg-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                          />
                        </div>

                        <button
                          type="submit"
                          disabled={changingPassword}
                          className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 disabled:opacity-50 shadow-sm"
                        >
                          {changingPassword ? (
                            <>
                              <Loader className="w-3.5 h-3.5 animate-spin" />
                              <span>Updating Password...</span>
                            </>
                          ) : (
                            <span>Update Password</span>
                          )}
                        </button>
                      </motion.form>
                    )}
                  </AnimatePresence>
                </div>

                {/* Logout Button */}
                <button
                  onClick={handleLogout}
                  className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-red-50 hover:bg-red-100 dark:bg-red-950/30 dark:hover:bg-red-950/50 text-red-600 dark:text-red-400 font-bold rounded-xl transition text-xs sm:text-sm"
                >
                  <LogOut className="w-4 h-4" />
                  Logout from Account
                </button>
              </div>
            </motion.div>
          </div>
        </div>
      )}
    </AnimatePresence>
  );
}
