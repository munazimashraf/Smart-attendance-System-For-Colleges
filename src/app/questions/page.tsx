"use client";

import { useState, useEffect, useMemo, Suspense } from "react";
import DashboardLayout from "@/components/layout/dashboard-layout";
import { useSession } from "next-auth/react";
import { motion, AnimatePresence } from "framer-motion";
import {
  HelpCircle,
  PlusCircle,
  Search,
  BookOpen,
  CheckCircle2,
  Trash2,
  Edit3,
  X,
  ChevronDown,
  ChevronUp,
  Tag,
  Award,
  Sparkles,
  Filter,
  Eye,
  EyeOff,
  FileText,
  UploadCloud,
  Download,
} from "lucide-react";
import axios from "axios";
import toast from "react-hot-toast";

interface Author {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: string;
}

interface Question {
  id: string;
  subject: string;
  courseName: string;
  semester: number;
  topic?: string | null;
  question: string;
  type: string;
  difficulty: string;
  marks?: number | null;
  options?: string | null;
  answer?: string | null;
  fileUrl?: string | null;
  fileName?: string | null;
  authorId: string;
  author: Author;
  createdAt: string;
}

function QuestionBankContent() {
  const { data: session } = useSession();
  const currentUser = session?.user as any;
  const isTeacherOrAdmin = ["TEACHER", "ADMIN", "HOD"].includes(currentUser?.role || "");

  const [questions, setQuestions] = useState<Question[]>([]);
  const [availableSubjects, setAvailableSubjects] = useState<string[]>([]);
  const [availableCourses, setAvailableCourses] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedSubject, setSelectedSubject] = useState("ALL");
  const [selectedType, setSelectedType] = useState("ALL");
  const [selectedDifficulty, setSelectedDifficulty] = useState("ALL");

  // Expanded answers map (questionId -> boolean)
  const [expandedAnswers, setExpandedAnswers] = useState<Record<string, boolean>>({});

  // Modal State
  const [showModal, setShowModal] = useState(false);
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [pdfUploading, setPdfUploading] = useState(false);

  const [form, setForm] = useState({
    subject: "",
    courseName: "MCA / MIT",
    semester: 1,
    topic: "",
    question: "",
    type: "Short Answer",
    difficulty: "Medium",
    marks: 5,
    options: "",
    answer: "",
    fileUrl: "",
    fileName: "",
  });

  const handlePdfFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      toast.error("Please upload a PDF file (.pdf)");
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      toast.error("PDF size should be under 10MB");
      return;
    }

    setPdfUploading(true);
    const reader = new FileReader();
    reader.onload = () => {
      const base64Data = reader.result as string;
      setForm((prev) => ({
        ...prev,
        fileUrl: base64Data,
        fileName: file.name,
      }));
      setPdfUploading(false);
      toast.success(`Attached "${file.name}"`);
    };
    reader.onerror = () => {
      toast.error("Failed to read PDF file");
      setPdfUploading(false);
    };
    reader.readAsDataURL(file);
  };

  const handleRemovePdf = () => {
    setForm((prev) => ({ ...prev, fileUrl: "", fileName: "" }));
  };

  useEffect(() => {
    fetchQuestions();
  }, [selectedSubject, selectedType, selectedDifficulty]);

  const fetchQuestions = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (selectedSubject !== "ALL") params.append("subject", selectedSubject);
      if (selectedType !== "ALL") params.append("type", selectedType);
      if (selectedDifficulty !== "ALL") params.append("difficulty", selectedDifficulty);
      if (searchTerm.trim()) params.append("q", searchTerm.trim());

      const res = await axios.get(`/api/questions?${params.toString()}`);
      setQuestions(res.data.questions || []);
      if (res.data.availableSubjects?.length > 0) {
        setAvailableSubjects(res.data.availableSubjects);
      }
      if (res.data.availableCourses?.length > 0) {
        setAvailableCourses(res.data.availableCourses);
      }
    } catch (error) {
      console.error("Failed to load questions:", error);
      toast.error("Failed to load questions");
    } finally {
      setLoading(false);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchQuestions();
  };

  const toggleAnswer = (id: string) => {
    setExpandedAnswers((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const openAddModal = () => {
    setEditingQuestionId(null);
    setForm({
      subject: availableSubjects[0] || "Database Management System",
      courseName: availableCourses[0] || "MCA / MIT",
      semester: 1,
      topic: "",
      question: "",
      type: "Short Answer",
      difficulty: "Medium",
      marks: 5,
      options: "",
      answer: "",
      fileUrl: "",
      fileName: "",
    });
    setShowModal(true);
  };

  const openEditModal = (q: Question) => {
    setEditingQuestionId(q.id);
    setForm({
      subject: q.subject,
      courseName: q.courseName,
      semester: q.semester,
      topic: q.topic || "",
      question: q.question,
      type: q.type,
      difficulty: q.difficulty,
      marks: q.marks || 5,
      options: q.options || "",
      answer: q.answer || "",
      fileUrl: q.fileUrl || "",
      fileName: q.fileName || "",
    });
    setShowModal(true);
  };

  const handleSaveQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.subject.trim()) {
      toast.error("Please enter or select a subject");
      return;
    }
    if (!form.question.trim()) {
      toast.error("Please enter the question text");
      return;
    }

    try {
      setSubmitting(true);
      if (editingQuestionId) {
        const res = await axios.put(`/api/questions/${editingQuestionId}`, form);
        toast.success(res.data.message || "Question updated successfully!");
        setQuestions((prev) =>
          prev.map((q) => (q.id === editingQuestionId ? res.data.question : q))
        );
      } else {
        const res = await axios.post("/api/questions", form);
        toast.success(res.data.message || "Question published successfully!");
        setQuestions((prev) => [res.data.question, ...prev]);
      }
      setShowModal(false);
    } catch (error: any) {
      const msg = error.response?.data?.error || "Failed to save question";
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to permanently delete this question?")) return;

    try {
      await axios.delete(`/api/questions/${id}`);
      toast.success("Question deleted");
      setQuestions((prev) => prev.filter((q) => q.id !== id));
    } catch (error: any) {
      toast.error(error.response?.data?.error || "Failed to delete question");
    }
  };

  const filteredQuestions = useMemo(() => {
    if (!searchTerm.trim()) return questions;
    const term = searchTerm.toLowerCase();
    return questions.filter(
      (q) =>
        q.question.toLowerCase().includes(term) ||
        q.subject.toLowerCase().includes(term) ||
        (q.topic && q.topic.toLowerCase().includes(term))
    );
  }, [questions, searchTerm]);

  const difficultyPill = (diff: string) => {
    switch (diff.toLowerCase()) {
      case "easy":
        return (
          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-green-50 text-green-700 dark:bg-green-950/40 dark:text-green-300 border border-green-200/50">
            Easy
          </span>
        );
      case "hard":
        return (
          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300 border border-red-200/50">
            Hard
          </span>
        );
      default:
        return (
          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300 border border-amber-200/50">
            Medium
          </span>
        );
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6 max-w-7xl mx-auto pb-16">
        {/* Header Banner */}
        <div className="bg-gradient-to-r from-indigo-700 via-blue-600 to-purple-700 rounded-3xl p-6 sm:p-8 text-white shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/20 backdrop-blur-md text-xs font-semibold mb-2">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Academic Question Repository</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Question Bank
            </h1>
            <p className="text-blue-100 text-sm sm:text-base mt-1 max-w-xl">
              Curated exam and practice questions contributed by department faculty for semester exam preparation.
            </p>
          </div>

          {isTeacherOrAdmin && (
            <button
              onClick={openAddModal}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-white text-blue-700 hover:bg-blue-50 font-bold text-sm shadow-md transition transform active:scale-95 flex-shrink-0"
            >
              <PlusCircle className="w-5 h-5" />
              <span>Add New Question</span>
            </button>
          )}
        </div>

        {/* Search & Filter Controls */}
        <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800 space-y-3">
          <form onSubmit={handleSearchSubmit} className="flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="Search questions by topic, concept, subject keywords..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 text-sm border border-gray-200 dark:border-gray-700 rounded-xl dark:bg-slate-800 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-bold shadow-sm transition"
            >
              Search
            </button>
          </form>

          {/* Filter Dropdowns */}
          <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-gray-100 dark:border-gray-800 text-xs">
            <span className="font-semibold text-gray-500 dark:text-gray-400 flex items-center gap-1 mr-1">
              <Filter className="w-3.5 h-3.5" />
              <span>Filters:</span>
            </span>

            {/* Subject Filter */}
            <select
              value={selectedSubject}
              onChange={(e) => setSelectedSubject(e.target.value)}
              className="px-3 py-1.5 border border-gray-200 dark:border-gray-700 rounded-lg dark:bg-slate-800 dark:text-white font-medium focus:outline-none"
            >
              <option value="ALL">All Subjects</option>
              {availableSubjects.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            {/* Question Type Filter */}
            <select
              value={selectedType}
              onChange={(e) => setSelectedType(e.target.value)}
              className="px-3 py-1.5 border border-gray-200 dark:border-gray-700 rounded-lg dark:bg-slate-800 dark:text-white font-medium focus:outline-none"
            >
              <option value="ALL">All Types</option>
              <option value="Short Answer">Short Answer</option>
              <option value="Long Answer">Long Answer</option>
              <option value="MCQ">Multiple Choice (MCQ)</option>
              <option value="Lab/Practical">Lab / Practical</option>
            </select>

            {/* Difficulty Filter */}
            <select
              value={selectedDifficulty}
              onChange={(e) => setSelectedDifficulty(e.target.value)}
              className="px-3 py-1.5 border border-gray-200 dark:border-gray-700 rounded-lg dark:bg-slate-800 dark:text-white font-medium focus:outline-none"
            >
              <option value="ALL">All Difficulties</option>
              <option value="Easy">Easy</option>
              <option value="Medium">Medium</option>
              <option value="Hard">Hard</option>
            </select>

            {(selectedSubject !== "ALL" || selectedType !== "ALL" || selectedDifficulty !== "ALL" || searchTerm) && (
              <button
                onClick={() => {
                  setSelectedSubject("ALL");
                  setSelectedType("ALL");
                  setSelectedDifficulty("ALL");
                  setSearchTerm("");
                }}
                className="text-xs text-blue-600 dark:text-blue-400 hover:underline font-semibold ml-auto"
              >
                Clear Filters
              </button>
            )}
          </div>
        </div>

        {/* Questions List */}
        {loading ? (
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-12 text-center text-gray-500 border border-gray-100 dark:border-gray-800">
            <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
            <p className="text-sm">Loading questions from Question Bank...</p>
          </div>
        ) : filteredQuestions.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-12 text-center text-gray-500 border border-gray-100 dark:border-gray-800 space-y-3">
            <HelpCircle className="w-12 h-12 text-gray-300 mx-auto" />
            <h3 className="text-base font-bold text-gray-800 dark:text-gray-200">
              No questions found
            </h3>
            <p className="text-xs text-gray-500 max-w-md mx-auto">
              {isTeacherOrAdmin
                ? "No questions match your filter. Click '+ Add New Question' above to contribute questions for students!"
                : "No questions match your current filter. Check back soon or select another subject!"}
            </p>
            {isTeacherOrAdmin && (
              <button
                onClick={openAddModal}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-xs transition"
              >
                <PlusCircle className="w-4 h-4" />
                <span>Add First Question</span>
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400 px-1">
              <span>Showing {filteredQuestions.length} questions</span>
            </div>

            <div className="grid grid-cols-1 gap-4">
              {filteredQuestions.map((q, idx) => {
                const canModify =
                  isTeacherOrAdmin && (q.authorId === currentUser?.id || ["ADMIN", "HOD"].includes(currentUser?.role));
                const isAnswerOpen = !!expandedAnswers[q.id];

                return (
                  <motion.div
                    key={q.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.03 }}
                    className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-gray-100 dark:border-gray-800 shadow-sm hover:shadow-md transition space-y-3"
                  >
                    {/* Header Chips */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 dark:border-gray-800 pb-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300">
                          <BookOpen className="w-3.5 h-3.5" />
                          <span>{q.subject}</span>
                        </span>

                        {q.topic && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-xs font-medium bg-gray-100 dark:bg-slate-800 text-gray-700 dark:text-gray-300">
                            <Tag className="w-3 h-3 text-gray-400" />
                            <span>{q.topic}</span>
                          </span>
                        )}

                        <span className="px-2 py-0.5 rounded-lg text-xs font-semibold bg-purple-50 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300">
                          {q.type}
                        </span>

                        {difficultyPill(q.difficulty)}

                        {q.marks && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-gray-500 bg-gray-100 dark:bg-slate-800 px-2 py-0.5 rounded-md">
                            <Award className="w-3 h-3 text-amber-500" />
                            <span>{q.marks} Marks</span>
                          </span>
                        )}
                      </div>

                      {canModify && (
                        <div className="flex items-center gap-1.5 ml-auto">
                          <button
                            onClick={() => openEditModal(q)}
                            className="p-1.5 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/30 rounded-lg transition"
                            title="Edit Question"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(q.id)}
                            className="p-1.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg transition"
                            title="Delete Question"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Question Content */}
                    <div className="pt-1">
                      <p className="text-base font-semibold text-gray-900 dark:text-white leading-relaxed whitespace-pre-wrap">
                        {q.question}
                      </p>

                      {/* MCQ Options Display if available */}
                      {q.options && (
                        <div className="mt-3 p-3 bg-gray-50 dark:bg-slate-800/60 rounded-xl space-y-1.5 text-xs text-gray-700 dark:text-gray-300 border border-gray-100 dark:border-gray-800 font-mono">
                          <p className="font-bold text-[11px] uppercase tracking-wider text-gray-400">Options:</p>
                          <div className="whitespace-pre-wrap">{q.options}</div>
                        </div>
                      )}
                    </div>

                    {/* Solution / Model Answer Section */}
                    {q.answer && (
                      <div className="pt-2">
                        <button
                          type="button"
                          onClick={() => toggleAnswer(q.id)}
                          className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
                        >
                          {isAnswerOpen ? (
                            <>
                              <EyeOff className="w-3.5 h-3.5" />
                              <span>Hide Model Answer / Solution</span>
                              <ChevronUp className="w-3.5 h-3.5 ml-0.5" />
                            </>
                          ) : (
                            <>
                              <Eye className="w-3.5 h-3.5" />
                              <span>View Model Answer / Solution Hints</span>
                              <ChevronDown className="w-3.5 h-3.5 ml-0.5" />
                            </>
                          )}
                        </button>

                        <AnimatePresence>
                          {isAnswerOpen && (
                            <motion.div
                              initial={{ opacity: 0, height: 0 }}
                              animate={{ opacity: 1, height: "auto" }}
                              exit={{ opacity: 0, height: 0 }}
                              className="mt-2.5 p-3.5 bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900/50 rounded-xl text-xs sm:text-sm text-indigo-950 dark:text-indigo-200 whitespace-pre-wrap leading-relaxed"
                            >
                              <div className="font-bold text-xs uppercase tracking-wider text-indigo-700 dark:text-indigo-300 mb-1 flex items-center gap-1.5">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Model Answer / Hints:</span>
                              </div>
                              {q.answer}
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    )}

                    {/* Attached PDF Download */}
                    {q.fileUrl && (
                      <div className="pt-2">
                        <a
                          href={q.fileUrl}
                          download={q.fileName || "Question_Document.pdf"}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-red-50 hover:bg-red-100 dark:bg-red-950/40 dark:hover:bg-red-950/60 text-red-700 dark:text-red-300 border border-red-200/80 dark:border-red-900/60 text-xs font-bold transition shadow-sm"
                        >
                          <FileText className="w-4 h-4 text-red-600 dark:text-red-400" />
                          <span>Attached PDF: {q.fileName || "Download Question Document"}</span>
                          <Download className="w-3.5 h-3.5 opacity-70" />
                        </a>
                      </div>
                    )}

                    {/* Footer Info: Author & Date */}
                    <div className="flex items-center justify-between text-[11px] text-gray-400 pt-2 border-t border-gray-50 dark:border-gray-800/60">
                      <span>
                        Contributed by:{" "}
                        <strong className="text-gray-700 dark:text-gray-300 font-semibold">
                          {q.author?.firstName} {q.author?.lastName}
                        </strong>{" "}
                        ({q.author?.role})
                      </span>
                      <span>{new Date(q.createdAt).toLocaleDateString()}</span>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>
        )}

        {/* ADD / EDIT QUESTION MODAL */}
        <AnimatePresence>
          {showModal && (
            <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-sm p-3 sm:p-6 flex items-center justify-center">
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-gray-100 dark:border-gray-800 max-w-2xl w-full overflow-hidden flex flex-col"
              >
                {/* Modal Header */}
                <div className="px-6 py-4 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-950/40 dark:to-indigo-950/40">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-blue-600 text-white flex items-center justify-center font-bold shadow-md">
                      <HelpCircle className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="text-lg font-extrabold text-gray-900 dark:text-white">
                        {editingQuestionId ? "Edit Question" : "Add Question to Question Bank"}
                      </h2>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        Share academic questions for student practice
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => setShowModal(false)}
                    className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 rounded-xl transition"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Form */}
                <form onSubmit={handleSaveQuestion} className="p-6 space-y-4 overflow-y-auto max-h-[75vh]">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                        Subject *
                      </label>
                      <input
                        type="text"
                        required
                        list="subjects-datalist"
                        value={form.subject}
                        onChange={(e) => setForm({ ...form, subject: e.target.value })}
                        placeholder="e.g. Database Management System"
                        className="w-full px-3.5 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-xl dark:bg-slate-800 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                      />
                      <datalist id="subjects-datalist">
                        {availableSubjects.map((s) => (
                          <option key={s} value={s} />
                        ))}
                      </datalist>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                        Topic / Unit (Optional)
                      </label>
                      <input
                        type="text"
                        value={form.topic}
                        onChange={(e) => setForm({ ...form, topic: e.target.value })}
                        placeholder="e.g. Normalization, B-Trees, SQL Queries"
                        className="w-full px-3.5 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-xl dark:bg-slate-800 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                        Question Type
                      </label>
                      <select
                        value={form.type}
                        onChange={(e) => setForm({ ...form, type: e.target.value })}
                        className="w-full px-3.5 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-xl dark:bg-slate-800 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none font-medium"
                      >
                        <option value="Short Answer">Short Answer</option>
                        <option value="Long Answer">Long Answer</option>
                        <option value="MCQ">Multiple Choice (MCQ)</option>
                        <option value="Lab/Practical">Lab / Practical</option>
                      </select>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                          Difficulty
                        </label>
                        <select
                          value={form.difficulty}
                          onChange={(e) => setForm({ ...form, difficulty: e.target.value })}
                          className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-xl dark:bg-slate-800 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none font-medium"
                        >
                          <option value="Easy">Easy</option>
                          <option value="Medium">Medium</option>
                          <option value="Hard">Hard</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                          Marks
                        </label>
                        <input
                          type="number"
                          min="1"
                          max="100"
                          value={form.marks}
                          onChange={(e) => setForm({ ...form, marks: Number(e.target.value) })}
                          className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-xl dark:bg-slate-800 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                      Question Text *
                    </label>
                    <textarea
                      rows={4}
                      required
                      value={form.question}
                      onChange={(e) => setForm({ ...form, question: e.target.value })}
                      placeholder="Type the question content here..."
                      className="w-full p-3.5 text-sm border border-gray-200 dark:border-gray-700 rounded-xl dark:bg-slate-800 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    />
                  </div>

                  {form.type === "MCQ" && (
                    <div>
                      <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                        MCQ Options (One per line)
                      </label>
                      <textarea
                        rows={3}
                        value={form.options}
                        onChange={(e) => setForm({ ...form, options: e.target.value })}
                        placeholder={"A) First option\nB) Second option\nC) Third option\nD) Fourth option"}
                        className="w-full p-3 text-xs font-mono border border-gray-200 dark:border-gray-700 rounded-xl dark:bg-slate-800 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                      />
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                      Model Answer / Solution Hints (Optional)
                    </label>
                    <textarea
                      rows={3}
                      value={form.answer}
                      onChange={(e) => setForm({ ...form, answer: e.target.value })}
                      placeholder="Provide answer key, step-by-step solution, or hints for students..."
                      className="w-full p-3.5 text-sm border border-gray-200 dark:border-gray-700 rounded-xl dark:bg-slate-800 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    />
                  </div>

                  {/* PDF Attachment Section */}
                  <div className="bg-gray-50 dark:bg-slate-800/50 p-4 rounded-2xl border border-gray-200/70 dark:border-gray-700/60 space-y-2">
                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-300">
                      Attach Question Paper / Assignment (PDF)
                    </label>
                    <p className="text-[11px] text-gray-500 dark:text-gray-400">
                      Upload a question paper, syllabus, or problem sheet PDF (up to 10MB).
                    </p>

                    {form.fileUrl ? (
                      <div className="flex items-center justify-between p-3 bg-red-50 dark:bg-red-950/40 border border-red-200/80 dark:border-red-900/50 rounded-xl">
                        <div className="flex items-center gap-2 min-w-0">
                          <FileText className="w-5 h-5 text-red-600 dark:text-red-400 flex-shrink-0" />
                          <span className="text-xs font-bold text-red-900 dark:text-red-200 truncate">
                            {form.fileName || "Attached_Document.pdf"}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={handleRemovePdf}
                          className="text-xs font-bold text-red-600 hover:text-red-800 dark:text-red-400 dark:hover:text-red-300 px-2 py-1 rounded transition"
                        >
                          Remove
                        </button>
                      </div>
                    ) : (
                      <label className="flex items-center justify-center gap-2 p-3.5 border-2 border-dashed border-gray-300 dark:border-gray-700 hover:border-blue-500 dark:hover:border-blue-400 rounded-xl cursor-pointer text-xs font-semibold text-gray-600 dark:text-gray-300 bg-white dark:bg-slate-800 transition">
                        <UploadCloud className="w-4 h-4 text-blue-600" />
                        <span>{pdfUploading ? "Processing PDF..." : "Click to attach Question PDF"}</span>
                        <input
                          type="file"
                          accept="application/pdf"
                          disabled={pdfUploading}
                          onChange={handlePdfFileChange}
                          className="hidden"
                        />
                      </label>
                    )}
                  </div>

                  {/* Modal Footer */}
                  <div className="pt-3 border-t border-gray-100 dark:border-gray-800 flex items-center justify-end gap-3">
                    <button
                      type="button"
                      onClick={() => setShowModal(false)}
                      className="px-4 py-2 text-sm font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-xl transition"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 rounded-xl transition shadow-md"
                    >
                      {submitting ? (
                        <>
                          <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                          <span>Saving...</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-4 h-4" />
                          <span>{editingQuestionId ? "Update Question" : "Publish to Bank"}</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </div>
    </DashboardLayout>
  );
}

export default function QuestionBankPage() {
  return (
    <Suspense
      fallback={
        <DashboardLayout>
          <div className="p-12 text-center text-gray-500 text-sm">
            <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
            Loading Question Bank...
          </div>
        </DashboardLayout>
      }
    >
      <QuestionBankContent />
    </Suspense>
  );
}
