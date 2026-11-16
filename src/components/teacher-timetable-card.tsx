"use client";

import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Calendar,
  Clock,
  MapPin,
  Download,
  ExternalLink,
  Trash2,
  X,
  ArrowRight,
  Maximize2,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Image as ImageIcon,
  Camera,
} from "lucide-react";
import axios from "axios";
import toast from "react-hot-toast";
import Link from "next/link";
import { formatTimeOnly } from "@/lib/timetable";

interface TimetableSlot {
  id?: string;
  day?: string;
  dayName?: string;
  dayOfWeek: number;
  period?: number | string;
  startTime?: string;
  endTime?: string;
  room?: string;
  subject?: string;
  className?: string;
  section?: string;
  isLab?: boolean;
  classId?: string;
}

interface TimetableDoc {
  url: string;
  fileName: string;
  fileType: string;
  uploadedAt: string;
  uploadedBy: string;
  isDefault?: boolean;
}

interface TeacherTimetableCardProps {
  teacherId?: string;
  isHodOrAdmin?: boolean;
  teacherName?: string;
}

const dayNames = ["Mon", "Tue", "Wed", "Thu", "Fri"];
const dayIndexMap: Record<number, string> = {
  1: "Mon",
  2: "Tue",
  3: "Wed",
  4: "Thu",
  5: "Fri",
};

const OFFICIAL_FALLBACK_DOC: TimetableDoc = {
  url: "/timetables/official-timetable.jpg",
  fileName: "DoCS_MCA_Official_Timetable.jpg",
  fileType: "image/jpeg",
  uploadedAt: new Date().toISOString(),
  uploadedBy: "Department of Computer Science",
  isDefault: true,
};

async function compressImageClientSide(file: File): Promise<File> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const MAX_DIM = 1920;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > MAX_DIM) {
            height = Math.round((height * MAX_DIM) / width);
            width = MAX_DIM;
          }
        } else {
          if (height > MAX_DIM) {
            width = Math.round((width * MAX_DIM) / height);
            height = MAX_DIM;
          }
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) return resolve(file);

        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob(
          (blob) => {
            if (!blob) return resolve(file);
            const compressed = new File([blob], file.name.replace(/\.[^/.]+$/, ".jpg"), {
              type: "image/jpeg",
              lastModified: Date.now(),
            });
            resolve(compressed);
          },
          "image/jpeg",
          0.85
        );
      };
      img.onerror = () => resolve(file);
      img.src = e.target?.result as string;
    };
    reader.onerror = () => resolve(file);
    reader.readAsDataURL(file);
  });
}

export function TeacherTimetableCard({
  teacherId,
  isHodOrAdmin: _isHodOrAdmin = false,
  teacherName,
}: TeacherTimetableCardProps) {
  const [loading, setLoading] = useState(true);
  const [timetableDoc, setTimetableDoc] = useState<TimetableDoc | null>(null);
  const [dbSlots, setDbSlots] = useState<any[]>([]);
  const [fallbackSlots, setFallbackSlots] = useState<any[]>([]);
  const [selectedDay, setSelectedDay] = useState<string>(() => {
    const today = new Date().getDay();
    return dayIndexMap[today] || "Mon";
  });
  const [viewMode, setViewMode] = useState<"photo" | "schedule">("photo");
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [showPhotoViewer, setShowPhotoViewer] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [filePreview, setFilePreview] = useState<string | null>(null);
  const [zoomLevel, setZoomLevel] = useState(1);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const storageKey = `teacher_timetable_doc_${teacherId || "current"}`;

  useEffect(() => {
    // Check localStorage first for instant display without flicker
    try {
      const cached = localStorage.getItem(storageKey);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed?.url) {
          setTimetableDoc(parsed);
        }
      }
    } catch (_e) {}

    fetchTimetableData();
  }, [teacherId]);

  const fetchTimetableData = async () => {
    try {
      setLoading(true);
      const url = teacherId
        ? `/api/teacher/timetable?teacherId=${teacherId}`
        : "/api/teacher/timetable";
      const res = await axios.get(url);
      if (res.data.document) {
        setTimetableDoc(res.data.document);
        try {
          localStorage.setItem(storageKey, JSON.stringify(res.data.document));
        } catch (_e) {}
      } else {
        // Fall back to official departmental timetable photo
        setTimetableDoc(OFFICIAL_FALLBACK_DOC);
        try {
          localStorage.removeItem(storageKey);
        } catch (_e) {}
      }
      setDbSlots(res.data.dbSlots || []);
      setFallbackSlots(res.data.fallbackSlots || []);
    } catch (err: any) {
      console.error("Failed to load teacher timetable:", err);
      if (!timetableDoc) {
        setTimetableDoc(OFFICIAL_FALLBACK_DOC);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.includes("pdf") && !file.type.startsWith("image/")) {
      toast.error("Please upload a photo (PNG, JPG) or PDF");
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      toast.error("File size must be under 15MB");
      return;
    }

    setSelectedFile(file);
    if (file.type.startsWith("image/")) {
      const reader = new FileReader();
      reader.onload = () => setFilePreview(reader.result as string);
      reader.readAsDataURL(file);
    } else {
      setFilePreview(null);
    }
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      toast.error("Please select a timetable photo to upload");
      return;
    }

    try {
      setUploading(true);

      // Compress client-side if it's an image larger than 500KB for instant upload
      let fileToSend = selectedFile;
      if (selectedFile.type.startsWith("image/") && selectedFile.size > 500 * 1024) {
        try {
          fileToSend = await compressImageClientSide(selectedFile);
        } catch (_cErr) {
          fileToSend = selectedFile;
        }
      }

      const formData = new FormData();
      formData.append("file", fileToSend);
      if (teacherId) {
        formData.append("teacherId", teacherId);
      }

      const res = await axios.post("/api/teacher/timetable", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      toast.success(res.data.message || "Timetable photo uploaded successfully!");
      setTimetableDoc(res.data.document);
      try {
        localStorage.setItem(storageKey, JSON.stringify(res.data.document));
      } catch (_e) {}
      setShowUploadModal(false);
      setSelectedFile(null);
      setFilePreview(null);
      setViewMode("photo");
    } catch (err: any) {
      toast.error(err?.response?.data?.error || "Failed to upload timetable");
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteDocument = async () => {
    if (!window.confirm("Are you sure you want to remove your custom timetable photo?")) return;
    try {
      const url = teacherId
        ? `/api/teacher/timetable?teacherId=${teacherId}`
        : "/api/teacher/timetable";
      await axios.delete(url);
      toast.success("Custom timetable removed. Switched to official department photo.");
      setTimetableDoc(OFFICIAL_FALLBACK_DOC);
      try {
        localStorage.removeItem(storageKey);
      } catch (_e) {}
    } catch (err: any) {
      toast.error(err?.response?.data?.error || "Failed to delete timetable");
    }
  };

  const allSlots: TimetableSlot[] =
    dbSlots.length > 0
      ? dbSlots.map((s) => ({
          id: s.id,
          dayOfWeek: s.dayOfWeek,
          startTime: s.startTime ? formatTimeOnly(s.startTime) : "",
          endTime: s.endTime ? formatTimeOnly(s.endTime) : "",
          room: s.room,
          subject: s.class?.subject || "Subject",
          className: s.class?.name || "Class",
          section: s.class?.section || "A",
          classId: s.classId,
        }))
      : fallbackSlots.map((s, idx) => ({
          id: `fallback-${idx}`,
          dayOfWeek: s.dayOfWeek,
          period: s.period,
          subject: s.subject,
          room: s.room,
          isLab: s.isLab,
        }));

  const filteredSlots = allSlots.filter((slot) => {
    const dayName = dayIndexMap[slot.dayOfWeek];
    return dayName === selectedDay;
  });

  const activePhotoUrl = timetableDoc?.url || "/timetables/official-timetable.jpg";
  const isPdf = timetableDoc?.fileType?.includes("pdf");

  return (
    <>
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.15 }}
        className="bg-white dark:bg-slate-900/95 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800 p-4 sm:p-5 overflow-hidden"
      >
        {/* Top Header Bar */}
        <div className="flex items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <ImageIcon className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-gray-900 dark:text-white truncate flex items-center gap-2">
                <span>{teacherName ? `${teacherName}'s Timetable` : "My Timetable"}</span>
                {timetableDoc && !timetableDoc.isDefault && (
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 shrink-0">
                    Custom Photo
                  </span>
                )}
              </h3>
              <p className="text-[11px] text-gray-500 dark:text-gray-400 truncate">
                Tap photo to enlarge &amp; zoom • Updated schedule
              </p>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-1.5 shrink-0">
            <Link
              href="/timetable"
              className="px-2.5 py-1.5 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 dark:hover:bg-blue-900/40 text-[11px] font-bold text-blue-700 dark:text-blue-300 transition flex items-center gap-1"
              title="View Complete Department Timetable"
            >
              <Calendar className="w-3 h-3 text-blue-600" />
              <span className="hidden sm:inline">Official Timetable</span>
            </Link>

            <button
              onClick={() => setViewMode(viewMode === "photo" ? "schedule" : "photo")}
              className="px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-slate-800 text-[11px] font-semibold text-gray-700 dark:text-gray-300 transition flex items-center gap-1"
              title="Toggle Photo / Slot View"
            >
              {viewMode === "photo" ? (
                <>
                  <Calendar className="w-3 h-3 text-blue-500" />
                  <span className="hidden sm:inline">Slot View</span>
                </>
              ) : (
                <>
                  <ImageIcon className="w-3 h-3 text-blue-500" />
                  <span>Photo View</span>
                </>
              )}
            </button>

            <button
              onClick={() => setShowUploadModal(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-[11px] font-bold shadow-xs transition"
              title="Upload custom timetable photo"
            >
              <Camera className="w-3 h-3" />
              <span>{timetableDoc?.isDefault ? "Upload Photo" : "Replace"}</span>
            </button>
          </div>
        </div>

        {/* VIEW 1: PHOTO VIEW (DEFAULT) */}
        {viewMode === "photo" && (
          <div className="relative group">
            {loading ? (
              <div className="h-48 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse flex items-center justify-center text-xs text-gray-400">
                Loading timetable photo...
              </div>
            ) : isPdf ? (
              // PDF container
              <div className="border border-gray-200 dark:border-gray-800 rounded-xl overflow-hidden bg-slate-50 dark:bg-slate-800/40 p-4 text-center">
                <div className="max-w-md mx-auto space-y-3">
                  <div className="w-12 h-12 rounded-xl bg-blue-100 dark:bg-blue-900/40 text-blue-600 mx-auto flex items-center justify-center">
                    <Calendar className="w-6 h-6" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-gray-900 dark:text-white">
                      {timetableDoc?.fileName || "Timetable Document (PDF)"}
                    </p>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Uploaded PDF Timetable Document
                    </p>
                  </div>
                  <div className="flex items-center justify-center gap-2 pt-1">
                    <a
                      href={activePhotoUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm transition"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      View PDF Fullscreen
                    </a>
                    <a
                      href={activePhotoUrl}
                      download={timetableDoc?.fileName || "timetable.pdf"}
                      className="px-3 py-2 border border-gray-300 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-slate-800 text-gray-700 dark:text-gray-300 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download
                    </a>
                  </div>
                </div>
              </div>
            ) : (
              // IMAGE / PHOTO VIEW: Clickable photo preview
              <div
                onClick={() => {
                  setZoomLevel(1);
                  setShowPhotoViewer(true);
                }}
                className="relative rounded-xl overflow-hidden border border-gray-200 dark:border-gray-800/80 cursor-pointer bg-slate-950 shadow-inner group/photo hover:ring-2 hover:ring-blue-500 transition"
              >
                {/* The Timetable Photo */}
                <div className="relative w-full max-h-56 sm:max-h-72 overflow-hidden flex items-center justify-center bg-slate-900">
                  <img
                    src={activePhotoUrl}
                    alt="Teacher Timetable"
                    className="w-full h-auto object-cover sm:object-contain transition-transform duration-300 group-hover/photo:scale-[1.02]"
                    loading="lazy"
                  />
                  {/* Subtle dark vignette on bottom */}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/20 pointer-events-none" />
                </div>

                {/* Floating pill badge on photo */}
                <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between pointer-events-none">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-black/70 backdrop-blur-md text-white border border-white/20 shadow-md">
                    <Maximize2 className="w-3 h-3 text-blue-400" />
                    <span>Tap to Open Photo (Zoom &amp; Pan)</span>
                  </span>

                  <span className="text-[10px] text-white/80 font-medium bg-black/60 backdrop-blur-md px-2 py-0.5 rounded-full border border-white/10">
                    🔍 Fullscreen
                  </span>
                </div>
              </div>
            )}
          </div>
        )}

        {/* VIEW 2: SCHEDULE BREAKDOWN VIEW */}
        {viewMode === "schedule" && (
          <div className="space-y-3 pt-1">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {dayNames.map((d) => (
                <button
                  key={d}
                  onClick={() => setSelectedDay(d)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                    selectedDay === d
                      ? "bg-blue-600 text-white shadow-sm"
                      : "border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-slate-800"
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>

            {filteredSlots.length === 0 ? (
              <div className="text-center py-6 px-4 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-dashed border-gray-200 dark:border-gray-800">
                <p className="text-xs text-gray-500">No scheduled classes for {selectedDay}.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {filteredSlots.map((slot, i) => (
                  <div
                    key={slot.id || i}
                    className="p-3 border border-gray-200 dark:border-gray-700/80 rounded-xl bg-slate-50/60 dark:bg-slate-800/50 space-y-1.5 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-bold text-gray-900 dark:text-white line-clamp-1">
                        {slot.subject}
                      </p>
                      {slot.isLab && (
                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                          LAB
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-[11px] text-gray-500 dark:text-gray-400">
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3 text-blue-500" />
                        {slot.startTime ? `${slot.startTime} - ${slot.endTime}` : `Period ${slot.period || "-"}`}
                      </span>
                      {slot.room && (
                        <span className="flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-emerald-500" />
                          {slot.room}
                        </span>
                      )}
                    </div>
                    {slot.classId && (
                      <Link
                        href={`/teacher/attendance?classId=${slot.classId}`}
                        className="inline-flex items-center gap-1 font-bold text-blue-600 dark:text-blue-400 text-[11px] hover:underline pt-0.5"
                      >
                        Start Attendance <ArrowRight className="w-3 h-3" />
                      </Link>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </motion.div>

      {/* FULLSCREEN PHOTO LIGHTBOX VIEWER MODAL */}
      <AnimatePresence>
        {showPhotoViewer && (
          <div className="fixed inset-0 z-50 flex flex-col bg-black/95 backdrop-blur-md">
            {/* Lightbox Toolbar Header */}
            <div className="flex items-center justify-between px-4 py-3 bg-black/80 border-b border-white/10 shrink-0 text-white z-10">
              <div className="flex items-center gap-2 min-w-0">
                <ImageIcon className="w-4 h-4 text-blue-400 shrink-0" />
                <span className="text-sm font-bold truncate">
                  {teacherName ? `${teacherName}'s Timetable` : "Timetable Photo"}
                </span>
                <span className="text-[10px] text-gray-400 hidden sm:inline">
                  (Zoom: {Math.round(zoomLevel * 100)}%)
                </span>
              </div>

              {/* Controls */}
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setZoomLevel((z) => Math.min(3, z + 0.25))}
                  className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white transition"
                  title="Zoom In"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setZoomLevel((z) => Math.max(0.75, z - 0.25))}
                  className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white transition"
                  title="Zoom Out"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setZoomLevel(1)}
                  className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white transition"
                  title="Reset Zoom"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
                <a
                  href={activePhotoUrl}
                  download={timetableDoc?.fileName || "timetable_photo.jpg"}
                  className="p-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white transition"
                  title="Download Photo"
                >
                  <Download className="w-4 h-4" />
                </a>
                <button
                  onClick={() => setShowPhotoViewer(false)}
                  className="p-2 rounded-lg bg-white/10 hover:bg-red-600 text-white transition ml-1"
                  title="Close Fullscreen"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Scrollable / Zoomable Photo Area */}
            <div className="flex-1 overflow-auto flex items-center justify-center p-4">
              <motion.img
                key={zoomLevel}
                src={activePhotoUrl}
                alt="Timetable Full View"
                style={{
                  transform: `scale(${zoomLevel})`,
                  transformOrigin: "center center",
                  transition: "transform 0.2s ease-out",
                }}
                className="max-h-[85vh] max-w-[95vw] object-contain rounded-lg shadow-2xl select-none"
              />
            </div>

            {/* Bottom Footer Tip */}
            <div className="py-2.5 px-4 bg-black/80 border-t border-white/10 text-center text-xs text-gray-400 shrink-0 flex items-center justify-between">
              <span className="text-[11px]">
                {timetableDoc?.isDefault
                  ? "Showing Official DoCS Timetable Photo"
                  : `Uploaded by ${timetableDoc?.uploadedBy}`}
              </span>
              <button
                onClick={() => {
                  setShowPhotoViewer(false);
                  setShowUploadModal(true);
                }}
                className="text-xs text-blue-400 hover:text-blue-300 font-semibold underline"
              >
                Upload Different Photo
              </button>
            </div>
          </div>
        )}
      </AnimatePresence>

      {/* UPLOAD TIMETABLE PHOTO MODAL */}
      <AnimatePresence>
        {showUploadModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white dark:bg-slate-900 rounded-2xl shadow-xl max-w-md w-full p-6 border border-gray-200 dark:border-gray-800 relative"
            >
              <button
                onClick={() => setShowUploadModal(false)}
                className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="w-12 h-12 rounded-xl bg-blue-100 dark:bg-blue-900/40 text-blue-600 flex items-center justify-center mb-4">
                <Camera className="w-6 h-6" />
              </div>

              <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-1">
                {teacherName ? `Upload Timetable Photo for ${teacherName}` : "Upload Timetable Photo"}
              </h3>
              <p className="text-xs text-gray-500 mb-5">
                Take a photo or upload an image of your timetable sheet (PNG, JPG, or PDF).
              </p>

              <form onSubmit={handleUploadSubmit} className="space-y-4">
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed border-gray-300 dark:border-gray-700 hover:border-blue-500 dark:hover:border-blue-500 rounded-xl p-6 text-center cursor-pointer transition bg-slate-50/50 dark:bg-slate-800/30"
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*,.pdf"
                    onChange={handleFileChange}
                    className="hidden"
                  />

                  {selectedFile ? (
                    <div>
                      <ImageIcon className="w-8 h-8 text-blue-600 mx-auto mb-2" />
                      <p className="text-xs font-bold text-gray-900 dark:text-white truncate">
                        {selectedFile.name}
                      </p>
                      <p className="text-[11px] text-gray-400 mt-0.5">
                        {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB • Tap to change
                      </p>
                    </div>
                  ) : (
                    <div>
                      <Camera className="w-8 h-8 text-gray-400 mx-auto mb-2" />
                      <p className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                        Tap to take photo or choose from library
                      </p>
                      <p className="text-[11px] text-gray-400 mt-1">
                        Supports Camera photos, PNG, JPG, or PDF (up to 15MB)
                      </p>
                    </div>
                  )}
                </div>

                {filePreview && (
                  <div className="max-h-44 overflow-hidden rounded-lg border border-gray-200 dark:border-gray-700">
                    <img src={filePreview} alt="Preview" className="w-full object-cover" />
                  </div>
                )}

                {timetableDoc && !timetableDoc.isDefault && (
                  <button
                    type="button"
                    onClick={handleDeleteDocument}
                    className="w-full py-2 text-xs font-semibold text-red-600 hover:text-red-700 dark:text-red-400 flex items-center justify-center gap-1.5"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Reset to Default Department Photo
                  </button>
                )}

                <div className="flex gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowUploadModal(false)}
                    className="flex-1 py-2.5 border border-gray-300 dark:border-gray-700 rounded-xl text-xs font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-slate-800 transition"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={uploading || !selectedFile}
                    className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold shadow-sm transition"
                  >
                    {uploading ? "Uploading..." : "Save Timetable Photo"}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
