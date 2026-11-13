"use client";

import { useState, useRef } from "react";
import { useSession } from "next-auth/react";
import DashboardLayout from "@/components/layout/dashboard-layout";
import { motion } from "framer-motion";
import {
  Upload,
  Download,
  CheckCircle,
  AlertCircle,
  Users,
  Loader,
  Sparkles,
  ClipboardList,
} from "lucide-react";
import axios from "axios";
import toast from "react-hot-toast";

interface ImportResult {
  message: string;
  success: number;
  failed: number;
  errors: string[];
  created: Array<{ id: string; email: string; name: string; rollNumber?: string }>;
}

export default function BulkImportPage() {
  const { data: session } = useSession();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [tab, setTab] = useState<"file" | "paste">("paste");
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [fileName, setFileName] = useState("");
  const [pastedData, setPastedData] = useState("");

  const userRole = (session?.user as any)?.role;

  // Check authorization
  if (userRole !== "HOD" && userRole !== "ADMIN") {
    return (
      <DashboardLayout>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-2xl p-6 text-center max-w-md mx-auto my-8"
        >
          <AlertCircle className="w-12 h-12 mx-auto text-red-600 mb-3" />
          <h2 className="text-xl font-bold text-red-800 dark:text-red-400 mb-2">
            Access Restricted
          </h2>
          <p className="text-sm text-red-700 dark:text-red-300">
            Only HOD and Admin can bulk import student records.
          </p>
        </motion.div>
      </DashboardLayout>
    );
  }

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.name.toLowerCase().endsWith(".csv")) {
      toast.error("Please select a valid CSV file");
      return;
    }

    setFileName(file.name);
    setResult(null);
  };

  const handleImportFile = async () => {
    const file = fileInputRef.current?.files?.[0];
    if (!file) {
      toast.error("Please select a CSV file first");
      return;
    }

    setUploading(true);
    setResult(null);
    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await axios.post("/api/import/students", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      setResult(response.data);
      toast.success(response.data.message || "Import processed successfully!");
    } catch (error: any) {
      console.error("Import error:", error);
      toast.error(error?.response?.data?.error || "Failed to import students");
    } finally {
      setUploading(false);
    }
  };

  const handleImportPasted = async () => {
    if (!pastedData.trim()) {
      toast.error("Please paste CSV data or roll numbers");
      return;
    }

    setUploading(true);
    setResult(null);
    try {
      let csvContent = pastedData.trim();
      // If user pasted without headers, auto-detect header
      if (
        !csvContent.toLowerCase().includes("firstname") &&
        !csvContent.toLowerCase().includes("email")
      ) {
        csvContent = `firstName,lastName,email,registrationNumber,department,semester,course,password\n${csvContent}`;
      }

      const response = await axios.post(
        "/api/import/students",
        { csvText: csvContent },
        { headers: { "Content-Type": "application/json" } }
      );

      setResult(response.data);
      toast.success(response.data.message || "Import completed!");
    } catch (error: any) {
      console.error("Import error:", error);
      toast.error(error?.response?.data?.error || "Failed to import students");
    } finally {
      setUploading(false);
    }
  };

  // Quick Demo / Test Helper: Generates 100 sample student records
  const generateSample100 = () => {
    const timeCode = Date.now().toString().slice(-4);
    let sample = "firstName,lastName,email,registrationNumber,department,semester,course,password\n";
    for (let i = 1; i <= 100; i++) {
      const roll = `MCA-${timeCode}-${String(i).padStart(3, "0")}`;
      sample += `Student,${i},student_${roll.toLowerCase()}@university.edu,${roll},Computer Science,1,MCA / MIT,Demo@123\n`;
    }
    setPastedData(sample);
    setTab("paste");
    toast.success("Loaded 100 sample student records ready for fast import!");
  };

  const downloadTemplate = () => {
    const template = `firstName,lastName,email,registrationNumber,department,semester,course,password
Aamir,Khan,aamir.khan@university.edu,2024-MCA-01,Computer Science,1,MCA / MIT,Demo@123
Fatima,Zehra,fatima.zehra@university.edu,2024-MCA-02,Computer Science,1,MCA / MIT,Demo@123
Mohammad,Iqbal,iqbal.m@university.edu,2024-MCA-03,Computer Science,1,MCA / MIT,Demo@123`;

    const blob = new Blob([template], { type: "text/csv;charset=utf-8;" });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", "student_bulk_import_template.csv");
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);

    toast.success("CSV template downloaded!");
  };

  return (
    <DashboardLayout>
      <div className="space-y-5 max-w-4xl mx-auto pb-8">
        {/* Mobile-Friendly Banner */}
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 rounded-2xl p-5 md:p-6 text-white shadow-sm"
        >
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-white/20 backdrop-blur-md flex items-center justify-center flex-shrink-0">
              <Users className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl md:text-2xl font-extrabold">Fast Bulk Student Import</h1>
              <p className="text-xs md:text-sm text-purple-100 mt-0.5">
                Efficiently import 100+ students in seconds with auto-course enrollment.
              </p>
            </div>
          </div>
        </motion.div>

        {/* Tab Selection (Mobile-Friendly segmented control) */}
        <div className="flex bg-gray-100 dark:bg-slate-800 p-1.5 rounded-xl border border-gray-200 dark:border-gray-700">
          <button
            onClick={() => setTab("paste")}
            className={`flex-1 py-2.5 px-3 rounded-lg text-xs md:text-sm font-semibold transition flex items-center justify-center gap-1.5 ${
              tab === "paste"
                ? "bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-sm"
                : "text-gray-600 dark:text-gray-400 hover:text-gray-900"
            }`}
          >
            <ClipboardList className="w-4 h-4" />
            Paste Data (Mobile Friendly)
          </button>
          <button
            onClick={() => setTab("file")}
            className={`flex-1 py-2.5 px-3 rounded-lg text-xs md:text-sm font-semibold transition flex items-center justify-center gap-1.5 ${
              tab === "file"
                ? "bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-sm"
                : "text-gray-600 dark:text-gray-400 hover:text-gray-900"
            }`}
          >
            <Upload className="w-4 h-4" />
            Upload CSV File
          </button>
        </div>

        {/* TAB 1: PASTE DATA (Ideal for phones) */}
        {tab === "paste" && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="bg-white dark:bg-slate-900 rounded-2xl p-5 md:p-6 shadow-sm border border-gray-200 dark:border-gray-800 space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="font-bold text-gray-900 dark:text-white text-sm md:text-base">
                  Paste Student Records
                </h3>
                <p className="text-xs text-gray-500">
                  Format: <code>firstName,lastName,email,rollNumber,department,semester,course</code>
                </p>
              </div>

              <button
                type="button"
                onClick={generateSample100}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 dark:bg-blue-950/50 hover:bg-blue-100 text-blue-700 dark:text-blue-300 rounded-lg text-xs font-semibold self-start sm:self-auto transition"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Fill 100 Sample Students
              </button>
            </div>

            <textarea
              rows={8}
              value={pastedData}
              onChange={(e) => setPastedData(e.target.value)}
              placeholder={`firstName,lastName,email,registrationNumber,department,semester,course,password
Aamir,Khan,aamir@iust.ac.in,2024-MCA-01,Computer Science,1,MCA / MIT,Demo@123
Fatima,Zehra,fatima@iust.ac.in,2024-MCA-02,Computer Science,1,MCA / MIT,Demo@123`}
              className="w-full font-mono text-xs p-3.5 border border-gray-300 dark:border-gray-700 rounded-xl focus:ring-2 focus:ring-blue-500 dark:bg-slate-800 dark:text-white focus:outline-none"
            />

            <button
              onClick={handleImportPasted}
              disabled={uploading || !pastedData.trim()}
              className="w-full py-3.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-xl font-bold text-sm shadow-sm transition flex items-center justify-center gap-2"
            >
              {uploading ? (
                <>
                  <Loader className="w-4 h-4 animate-spin" />
                  Importing Students Fast...
                </>
              ) : (
                <>
                  <Upload className="w-4 h-4" />
                  Import Students Now
                </>
              )}
            </button>
          </motion.div>
        )}

        {/* TAB 2: UPLOAD CSV FILE */}
        {tab === "file" && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="bg-white dark:bg-slate-900 rounded-2xl p-5 md:p-6 shadow-sm border border-gray-200 dark:border-gray-800 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-gray-900 dark:text-white text-sm md:text-base">
                Upload CSV File
              </h3>
              <button
                onClick={downloadTemplate}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-gray-300 dark:border-gray-700 rounded-lg text-xs font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-50 transition"
              >
                <Download className="w-3.5 h-3.5" />
                Template
              </button>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept=".csv"
              onChange={handleFileSelect}
              className="hidden"
            />

            <button
              onClick={() => fileInputRef.current?.click()}
              className="w-full border-2 border-dashed border-gray-300 dark:border-gray-700 rounded-2xl p-8 hover:border-blue-500 transition text-center cursor-pointer group bg-slate-50/50 dark:bg-slate-800/40"
            >
              <Upload className="w-10 h-10 mx-auto text-gray-400 group-hover:text-blue-500 transition mb-2" />
              <p className="text-sm font-semibold text-gray-800 dark:text-gray-200 mb-1">
                {fileName || "Tap to select CSV file"}
              </p>
              <p className="text-xs text-gray-400">Standard CSV format with student records</p>
            </button>

            <button
              onClick={handleImportFile}
              disabled={uploading || !fileName}
              className="w-full py-3.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-xl font-bold text-sm shadow-sm transition flex items-center justify-center gap-2"
            >
              {uploading ? (
                <>
                  <Loader className="w-4 h-4 animate-spin" />
                  Importing Students Fast...
                </>
              ) : (
                <>
                  <Upload className="w-4 h-4" />
                  Upload &amp; Import File
                </>
              )}
            </button>
          </motion.div>
        )}

        {/* RESULTS CARD */}
        {result && (
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white dark:bg-slate-900 rounded-2xl p-5 md:p-6 shadow-sm border border-gray-200 dark:border-gray-800 space-y-4"
          >
            <h3 className="font-bold text-gray-900 dark:text-white text-base">Import Summary</h3>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-4 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-xl text-center">
                <CheckCircle className="w-6 h-6 text-emerald-600 mx-auto mb-1" />
                <p className="text-2xl font-black text-emerald-700 dark:text-emerald-300">
                  {result.success}
                </p>
                <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  Successfully Added
                </p>
              </div>

              <div className="p-4 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-xl text-center">
                <AlertCircle className="w-6 h-6 text-amber-600 mx-auto mb-1" />
                <p className="text-2xl font-black text-amber-700 dark:text-amber-300">
                  {result.failed}
                </p>
                <p className="text-xs font-semibold text-amber-600 dark:text-amber-400">
                  Skipped / Errors
                </p>
              </div>
            </div>

            {/* Error List */}
            {result.errors && result.errors.length > 0 && (
              <div className="p-4 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 rounded-xl text-xs text-red-700 dark:text-red-300 max-h-48 overflow-y-auto space-y-1">
                <p className="font-bold mb-1">Details on Skipped Rows:</p>
                {result.errors.map((err, idx) => (
                  <p key={idx}>• {err}</p>
                ))}
              </div>
            )}

            {/* Success List (Mobile Card Stack) */}
            {result.created && result.created.length > 0 && (
              <div>
                <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">
                  Created Students ({result.created.length})
                </h4>
                <div className="max-h-60 overflow-y-auto divide-y divide-gray-100 dark:divide-gray-800 border border-gray-100 dark:border-gray-800 rounded-xl">
                  {result.created.map((st) => (
                    <div
                      key={st.id}
                      className="p-3 flex items-center justify-between text-xs hover:bg-slate-50 dark:hover:bg-slate-800/40"
                    >
                      <div>
                        <p className="font-semibold text-gray-900 dark:text-white">{st.name}</p>
                        <p className="text-gray-500">{st.email}</p>
                      </div>
                      <span className="font-mono px-2 py-0.5 bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300 rounded font-semibold">
                        {st.rollNumber || "-"}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </motion.div>
        )}
      </div>
    </DashboardLayout>
  );
}
