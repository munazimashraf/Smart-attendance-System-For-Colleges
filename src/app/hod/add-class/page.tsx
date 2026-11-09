"use client";

import { useState, useEffect } from "react";
import { useSession } from "next-auth/react";
import DashboardLayout from "@/components/layout/dashboard-layout";
import { motion } from "framer-motion";
import { BookOpen, CheckCircle } from "lucide-react";
import axios from "axios";
import toast from "react-hot-toast";

interface Teacher {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  department: string;
}

export default function AddClassPage() {
  const { data: session } = useSession();
  const [name, setName] = useState("");
  const [subject, setSubject] = useState("");
  const [section, setSection] = useState("A");
  const [semester, setSemester] = useState(1);
  const [department, setDepartment] = useState("");
  const [teacherId, setTeacherId] = useState("");
  const [slots, setSlots] = useState([
    { dayOfWeek: new Date().getDay(), startTime: "10:00", endTime: "11:00", room: "" },
  ]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  // Auto-set department from session
  useEffect(() => {
    const hodDepartment = (session?.user as any)?.department;
    if (hodDepartment) {
      setDepartment(hodDepartment);
    }
  }, [session]);

  useEffect(() => {
    const fetchTeachers = async () => {
      try {
        const res = await axios.get("/api/teachers");
        setTeachers(res.data);
      } catch (error) {
        console.error("Failed to load teachers", error);
      }
    };
    fetchTeachers();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!name || !subject || !teacherId || slots.length === 0) {
      toast.error("Please fill all required fields and add at least one schedule");
      return;
    }

    setLoading(true);
    setSuccess(false);

    try {
      await axios.post("/api/classes", {
        name,
        subject,
        section,
        semester: Number(semester),
        department,
        teacherId,
        slots,
      });

      toast.success("Class created successfully!");
      setSuccess(true);

      // Reset form
      setName("");
      setSubject("");
      setSection("A");
      setSemester(1);
      setTeacherId("");
      setSlots([{ dayOfWeek: new Date().getDay(), startTime: "10:00", endTime: "11:00", room: "" }]);

      setTimeout(() => setSuccess(false), 3000);
    } catch (error: any) {
      const msg = error?.response?.data?.error || "Failed to add class";
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6 max-w-2xl mx-auto w-full">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-gradient-to-r from-teal-600 to-emerald-600 rounded-xl p-6 text-white"
        >
          <div className="flex items-center gap-3">
            <BookOpen className="w-8 h-8" />
            <div>
              <h2 className="text-2xl font-bold">Add New Class</h2>
              <p className="text-teal-100 mt-1">
                Create a new class and assign a teacher
              </p>
            </div>

          </div>
        </motion.div>

        {/* Success Banner */}
        {success && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-green-100 dark:bg-green-900/30 border border-green-300 dark:border-green-700 rounded-lg p-4 flex items-center gap-3"
          >
            <CheckCircle className="w-6 h-6 text-green-600" />
            <p className="font-semibold text-green-800 dark:text-green-400">
              Class created successfully!
            </p>
          </motion.div>
        )}

        {/* Form */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-white dark:bg-slate-900 rounded-lg shadow-sm p-6"
        >
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Class Name (e.g. B.Tech CSE) *
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="B.Tech CSE"
                  className="w-full px-4 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg dark:bg-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Subject *
                </label>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Data Structures"
                  className="w-full px-4 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg dark:bg-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                  required
                />
              </div>
            </div>

            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                  Class Schedule *
                </label>
                <button
                  type="button"
                  onClick={() => setSlots([...slots, { dayOfWeek: 1, startTime: "10:00", endTime: "11:00", room: "" }])}
                  className="text-sm text-teal-600 hover:text-teal-700 font-semibold text-left"
                >
                  + Add another day/time
                </button>
              </div>
              {slots.map((slot, index) => (
                <div key={index} className="grid grid-cols-1 sm:grid-cols-5 gap-3 items-end p-3 border border-gray-200 dark:border-gray-700 rounded-lg">
                  <div>
                    <label className="block text-xs text-gray-500 mb-1">Day</label>
                    <select value={slot.dayOfWeek} onChange={(e) => setSlots(slots.map((item, i) => i === index ? { ...item, dayOfWeek: Number(e.target.value) } : item))} className="w-full px-3 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg dark:bg-slate-800 dark:text-white">
                      {["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"].map((day, dayIndex) => <option key={day} value={dayIndex}>{day}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-gray-500 mb-1">Start</label>
                    <input type="time" value={slot.startTime} onChange={(e) => setSlots(slots.map((item, i) => i === index ? { ...item, startTime: e.target.value } : item))} className="w-full px-3 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg dark:bg-slate-800 dark:text-white" required />
                  </div>
                  <div>
                    <label className="block text-xs text-gray-500 mb-1">End</label>
                    <input type="time" value={slot.endTime} onChange={(e) => setSlots(slots.map((item, i) => i === index ? { ...item, endTime: e.target.value } : item))} className="w-full px-3 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg dark:bg-slate-800 dark:text-white" required />
                  </div>
                  <div>
                    <label className="block text-xs text-gray-500 mb-1">Room / Lab</label>
                    <input type="text" value={slot.room} onChange={(e) => setSlots(slots.map((item, i) => i === index ? { ...item, room: e.target.value } : item))} placeholder="Room 101" className="w-full px-3 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg dark:bg-slate-800 dark:text-white" required />
                  </div>
                  <button type="button" disabled={slots.length === 1} onClick={() => setSlots(slots.filter((_, i) => i !== index))} className="px-3 py-2.5 text-red-600 disabled:text-gray-400 border border-gray-200 rounded-lg">
                    Remove
                  </button>
                </div>
              ))}
              <p className="text-xs text-gray-500">Each row can have a different day, time, and classroom for the same subject.</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Section
                </label>
                <input
                  type="text"
                  value={section}
                  onChange={(e) => setSection(e.target.value)}
                  className="w-full px-4 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg dark:bg-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Semester
                </label>
                <input
                  type="number"
                  value={semester}
                  onChange={(e) => setSemester(Number(e.target.value))}
                  min="1"
                  max="8"
                  className="w-full px-4 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg dark:bg-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Department *
                </label>
                <input
                  type="text"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  placeholder="e.g. Computer Science"
                  className="w-full px-4 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg dark:bg-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Assign Teacher *
              </label>
              <select
                value={teacherId}
                onChange={(e) => setTeacherId(e.target.value)}
                className="w-full px-4 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg dark:bg-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                required
              >
                <option value="">-- Select a Teacher --</option>
                {teachers.map((teacher) => (
                  <option key={teacher.id} value={teacher.id}>
                    {teacher.firstName} {teacher.lastName} ({teacher.email})
                  </option>
                ))}
              </select>
            </div>

            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white font-semibold py-3 rounded-lg transition disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? (
                "Adding Class..."
              ) : (
                <>
                  <BookOpen className="w-5 h-5" />
                  Add Class
                </>
              )}
            </motion.button>
          </form>
        </motion.div>
      </div>
    </DashboardLayout>
  );
}
