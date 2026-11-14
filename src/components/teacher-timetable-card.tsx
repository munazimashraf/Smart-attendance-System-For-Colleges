"use client";

import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Calendar,
  Clock,
  MapPin,
  Upload,
  FileText,
  Download,
  ExternalLink,
  Trash2,
  CheckCircle2,
  X,
  FileSpreadsheet,
  ArrowRight,
} from "lucide-react";
import axios from "axios";
import toast from "react-hot-toast";
import Link from "next/link";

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
  const [activeTab, setActiveTab] = useState<"schedule" | "document">("schedule");
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [filePreview, setFilePreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetchTimetableData();
  }, [teacherId]);

  const fetchTimetableData = async () => {
    try {
      setLoading(true);
      const url = teacherId
        ? `/api/teacher/timetable?teacherId=${teacherId}`
        : "/api/teacher/timetable";
      const res = await axios.get(url);
      setTimetableDoc(res.data.document || null);
      setDbSlots(res.data.dbSlots || []);
      setFallbackSlots(res.data.fallbackSlots || []);
    } catch (err: any) {
      console.error("Failed to load teacher timetable:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.includes("pdf") && !file.type.startsWith("image/")) {
      toast.error("Please upload a PDF or image file (PNG, JPG)");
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
      toast.error("Please select a file to upload");
      return;
    }

    try {
      setUploading(true);
      const formData = new FormData();
      formData.append("file", selectedFile);
      if (teacherId) {
        formData.append("teacherId", teacherId);
      }

      const res = await axios.post("/api/teacher/timetable", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      toast.success(res.data.message || "Timetable uploaded successfully!");
      setTimetableDoc(res.data.document);
      setShowUploadModal(false);
      setSelectedFile(null);
      setFilePreview(null);
      setActiveTab("document");
    } catch (err: any) {
      toast.error(err?.response?.data?.error || "Failed to upload timetable");
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteDocument = async () => {
    if (!window.confirm("Are you sure you want to delete this timetable document?")) return;
    try {
      const url = teacherId
        ? `/api/teacher/timetable?teacherId=${teacherId}`
        : "/api/teacher/timetable";
      await axios.delete(url);
      toast.success("Timetable document removed");
      setTimetableDoc(null);
      setActiveTab("schedule");
    } catch (err: any) {
      toast.error(err?.response?.data?.error || "Failed to delete timetable document");
    }
  };

  // Combine DB slots or fallback slots
  const allSlots: TimetableSlot[] =
    dbSlots.length > 0
      ? dbSlots.map((s) => ({
          id: s.id,
          dayOfWeek: s.dayOfWeek,
          startTime: s.startTime
            ? new Date(s.startTime).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
            : "",
          endTime: s.endTime
            ? new Date(s.endTime).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
            : "",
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

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.48 }}
      className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800 p-5 sm:p-6 overflow-hidden"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-gray-100 dark:border-gray-800">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-gray-900 dark:text-white flex items-center gap-2">
                {teacherName ? `${teacherName}'s Timetable` : "My Timetable"}
                {timetableDoc && (
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" />
                    Document Uploaded
                  </span>
                )}
              </h3>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Weekly scheduled lectures &amp; uploaded personal timetable sheet
              </p>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => setShowUploadModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shadow-sm transition"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{timetableDoc ? "Replace Document" : "Upload Timetable"}</span>
          </button>

          {timetableDoc && (
            <a
              href={timetableDoc.url}
              download={timetableDoc.fileName}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 px-3 py-2 border border-gray-300 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-slate-800 text-gray-700 dark:text-gray-300 rounded-xl text-xs font-semibold transition"
              title="Download Timetable Document"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Download</span>
            </a>
          )}
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 mt-4 mb-4">
        <button
          onClick={() => setActiveTab("schedule")}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
            activeTab === "schedule"
              ? "bg-blue-600 text-white shadow-sm"
              : "bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-slate-700"
          }`}
        >
          <Clock className="w-3.5 h-3.5" />
          Weekly Schedule ({allSlots.length} Slots)
        </button>

        <button
          onClick={() => setActiveTab("document")}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
            activeTab === "document"
              ? "bg-blue-600 text-white shadow-sm"
              : "bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-slate-700"
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          Uploaded Document {timetableDoc ? "✓" : ""}
        </button>
      </div>

      {/* TAB CONTENT: WEEKLY SCHEDULE */}
      {activeTab === "schedule" && (
        <div>
          {/* Day Selector */}
          <div className="flex items-center gap-1.5 mb-4 overflow-x-auto pb-1">
            {dayNames.map((d) => (
              <button
                key={d}
                onClick={() => setSelectedDay(d)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  selectedDay === d
                    ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-sm"
                    : "border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-slate-800"
                }`}
              >
                {d}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="text-center py-8 text-xs text-gray-500">Loading schedule...</div>
          ) : filteredSlots.length === 0 ? (
            <div className="text-center py-8 px-4 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-dashed border-gray-200 dark:border-gray-800">
              <Calendar className="w-8 h-8 text-gray-400 mx-auto mb-2 opacity-60" />
              <p className="text-xs font-medium text-gray-600 dark:text-gray-400">
                No classes scheduled for {selectedDay}.
              </p>
              <p className="text-[11px] text-gray-400 mt-1">
                You can also upload a PDF/Image of your full timetable using the button above.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredSlots.map((slot, i) => (
                <div
                  key={slot.id || i}
                  className="p-3.5 border border-gray-200 dark:border-gray-700/80 rounded-xl bg-slate-50/60 dark:bg-slate-800/50 hover:border-blue-500 transition space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-bold text-sm text-gray-900 dark:text-white line-clamp-1">
                      {slot.subject}
                    </p>
                    {slot.isLab && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                        LAB
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-3 text-xs text-gray-600 dark:text-gray-300">
                    <div className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-blue-500" />
                      <span>{slot.startTime ? `${slot.startTime} - ${slot.endTime}` : `Period ${slot.period || "-"}`}</span>
                    </div>
                    {slot.room && (
                      <div className="flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-emerald-500" />
                        <span>{slot.room}</span>
                      </div>
                    )}
                  </div>

                  {slot.className && (
                    <div className="flex items-center justify-between pt-1 border-t border-gray-200/60 dark:border-gray-700/60 text-[11px]">
                      <span className="text-gray-500 dark:text-gray-400">
                        {slot.className} • Sec {slot.section}
                      </span>
                      {slot.classId && (
                        <Link
                          href={`/teacher/attendance?classId=${slot.classId}`}
                          className="font-bold text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-0.5"
                        >
                          Attendance <ArrowRight className="w-3 h-3" />
                        </Link>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB CONTENT: UPLOADED DOCUMENT */}
      {activeTab === "document" && (
        <div>
          {timetableDoc ? (
            <div className="space-y-4">
              {/* Document Banner */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between p-4 bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 rounded-xl gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-blue-600 text-white flex items-center justify-center font-bold text-xs uppercase">
                    {timetableDoc.fileType.includes("pdf") ? "PDF" : "IMG"}
                  </div>
                  <div>
                    <p className="text-sm font-bold text-gray-900 dark:text-white truncate max-w-xs sm:max-w-md">
                      {timetableDoc.fileName}
                    </p>
                    <p className="text-[11px] text-gray-500 dark:text-gray-400">
                      Uploaded by {timetableDoc.uploadedBy} on {new Date(timetableDoc.uploadedAt).toLocaleDateString()}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <a
                    href={timetableDoc.url}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-1.5 bg-white dark:bg-slate-800 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-200 hover:bg-gray-50 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Open Full
                  </a>
                  <a
                    href={timetableDoc.url}
                    download={timetableDoc.fileName}
                    className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download
                  </a>
                  <button
                    onClick={handleDeleteDocument}
                    className="p-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg transition"
                    title="Remove timetable document"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Document Preview Box */}
              <div className="border border-gray-200 dark:border-gray-800 rounded-xl overflow-hidden bg-slate-50 dark:bg-slate-800/40 min-h-[350px] flex items-center justify-center">
                {timetableDoc.fileType.includes("pdf") ? (
                  <iframe
                    src={timetableDoc.url}
                    className="w-full h-[500px] border-none"
                    title="Teacher Timetable PDF"
                  />
                ) : (
                  <div className="p-4 text-center">
                    <img
                      src={timetableDoc.url}
                      alt="Uploaded Timetable"
                      className="max-h-[500px] mx-auto rounded-lg shadow-sm object-contain"
                    />
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="text-center py-12 px-4 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-dashed border-gray-200 dark:border-gray-800">
              <FileSpreadsheet className="w-12 h-12 text-gray-400 mx-auto mb-3 opacity-60" />
              <h4 className="text-sm font-bold text-gray-800 dark:text-gray-200">
                No Timetable Document Uploaded Yet
              </h4>
              <p className="text-xs text-gray-500 max-w-md mx-auto mt-1 mb-4">
                You, your Department HOD, or an Administrator can upload a personalized timetable sheet (PDF or image).
              </p>
              <button
                onClick={() => setShowUploadModal(true)}
                className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shadow-sm transition"
              >
                <Upload className="w-3.5 h-3.5" />
                Upload Timetable File Now
              </button>
            </div>
          )}
        </div>
      )}

      {/* UPLOAD MODAL */}
      <AnimatePresence>
        {showUploadModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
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
                <Upload className="w-6 h-6" />
              </div>

              <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-1">
                {teacherName ? `Upload Timetable for ${teacherName}` : "Upload My Timetable"}
              </h3>
              <p className="text-xs text-gray-500 mb-5">
                Upload your timetable sheet as a PDF document or high-resolution image (PNG, JPG).
              </p>

              <form onSubmit={handleUploadSubmit} className="space-y-4">
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed border-gray-300 dark:border-gray-700 hover:border-blue-500 dark:hover:border-blue-500 rounded-xl p-6 text-center cursor-pointer transition bg-slate-50/50 dark:bg-slate-800/30"
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,image/png,image/jpeg,image/jpg"
                    onChange={handleFileChange}
                    className="hidden"
                  />

                  {selectedFile ? (
                    <div>
                      <FileText className="w-8 h-8 text-blue-600 mx-auto mb-2" />
                      <p className="text-xs font-bold text-gray-900 dark:text-white truncate">
                        {selectedFile.name}
                      </p>
                      <p className="text-[11px] text-gray-400 mt-0.5">
                        {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB • Click to change file
                      </p>
                    </div>
                  ) : (
                    <div>
                      <Upload className="w-8 h-8 text-gray-400 mx-auto mb-2" />
                      <p className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                        Click to browse or drop file here
                      </p>
                      <p className="text-[11px] text-gray-400 mt-1">Supports PDF, PNG, JPG (up to 15MB)</p>
                    </div>
                  )}
                </div>

                {filePreview && (
                  <div className="max-h-40 overflow-hidden rounded-lg border border-gray-200">
                    <img src={filePreview} alt="Preview" className="w-full object-cover" />
                  </div>
                )}

                <div className="flex gap-3 pt-2">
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
                    {uploading ? "Uploading..." : "Save Timetable"}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
