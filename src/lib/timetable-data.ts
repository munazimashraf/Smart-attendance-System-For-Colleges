// Departmental Class Timetables
// Includes MCA 3rd Semester (Official Autumn 2026), MIT 3rd Semester, and MCA / MIT 1st Semester

export interface TimetableSlotItem {
  period: number | string;
  subject: string;
  teacher?: string;
  room?: string;
  isLunch?: boolean;
  isLab?: boolean;
  isSplit?: boolean;
  splitOptions?: { subject: string; teacher: string; room: string }[];
}

export interface DayScheduleItem {
  day: string;
  dayName: string;
  dayOfWeek: number;
  slots: TimetableSlotItem[];
}

export interface PeriodInfo {
  period: number | string;
  name: string;
  time: string;
  startTime: string;
  endTime: string;
  isLunch?: boolean;
  isLab?: boolean;
}

export interface CourseTimetable {
  id: string;
  courseName: string;
  semester: number;
  section: string;
  title: string;
  subtitle: string;
  department: string;
  periods: PeriodInfo[];
  days: DayScheduleItem[];
}

// Common Period Timings for IUST CS Department (MCA & General)
export const CS_DEPARTMENT_PERIODS: PeriodInfo[] = [
  { period: 1, name: "Period 1", time: "9:40 AM - 10:30 AM", startTime: "09:40", endTime: "10:30" },
  { period: 2, name: "Period 2", time: "10:30 AM - 11:20 AM", startTime: "10:30", endTime: "11:20" },
  { period: 3, name: "Period 3", time: "11:20 AM - 12:10 PM", startTime: "11:20", endTime: "12:10" },
  { period: 4, name: "Period 4", time: "12:10 PM - 1:00 PM", startTime: "12:10", endTime: "13:00" },
  { period: "LUNCH", name: "Lunch Break", time: "1:00 PM - 1:55 PM", startTime: "13:00", endTime: "13:55", isLunch: true },
  { period: 5, name: "Period 5", time: "1:55 PM - 2:45 PM", startTime: "13:55", endTime: "14:45" },
  { period: 6, name: "Period 6", time: "2:45 PM - 3:35 PM", startTime: "14:45", endTime: "15:35" },
  { period: 7, name: "Period 7", time: "3:35 PM - 4:25 PM", startTime: "15:35", endTime: "16:25" },
  { period: "1-2", name: "Period 1 & 2 (LAB)", time: "9:40 AM - 11:20 AM", startTime: "09:40", endTime: "11:20", isLab: true },
  { period: "2-3", name: "Period 2 & 3 (LAB)", time: "10:30 AM - 12:10 PM", startTime: "10:30", endTime: "12:10", isLab: true },
  { period: "6-7", name: "Period 6 & 7 (LAB)", time: "2:45 PM - 4:25 PM", startTime: "14:45", endTime: "16:25", isLab: true },
];

// Timings for MIT Semester 3rd (Official Autumn 2026)
export const MIT_SEM3_PERIODS: PeriodInfo[] = [
  { period: 1, name: "Period 1", time: "9:10 AM - 10:10 AM", startTime: "09:10", endTime: "10:10" },
  { period: 2, name: "Period 2", time: "10:10 AM - 11:10 AM", startTime: "10:10", endTime: "11:10" },
  { period: 3, name: "Period 3", time: "11:10 AM - 12:10 PM", startTime: "11:10", endTime: "12:10" },
  { period: 4, name: "Period 4", time: "12:10 PM - 1:10 PM", startTime: "12:10", endTime: "13:10" },
  { period: "LUNCH", name: "Lunch Break", time: "1:10 PM - 1:55 PM", startTime: "13:10", endTime: "13:55", isLunch: true },
  { period: 5, name: "Period 5", time: "1:55 PM - 2:55 PM", startTime: "13:55", endTime: "14:55" },
  { period: 6, name: "Period 6", time: "2:55 PM - 3:55 PM", startTime: "14:55", endTime: "15:55" },
  { period: 7, name: "Period 7", time: "3:55 PM - 4:55 PM", startTime: "15:55", endTime: "16:55" },
  { period: "1-2", name: "Period 1 & 2 (LAB)", time: "9:10 AM - 11:10 AM", startTime: "09:10", endTime: "11:10", isLab: true },
];

// =========================================================================
// 1. MCA SEMESTER 3rd (OFFICIAL TIMETABLE - AUTUMN 2026)
// =========================================================================
export const MCA_SEM3_TIMETABLE: CourseTimetable = {
  id: "MCA_SEM3",
  courseName: "MCA",
  semester: 3,
  section: "A",
  title: "Class Timetable — MCA, Semester 3rd",
  subtitle: "Autumn - 2026 — issued for the guidance of faculty and students.",
  department: "Computer Science",
  periods: CS_DEPARTMENT_PERIODS,
  days: [
    {
      day: "Mon",
      dayName: "Monday",
      dayOfWeek: 1,
      slots: [
        {
          period: "1-2",
          subject: "Full Stack Development",
          teacher: "Dr Farooq Ayoub",
          room: "Lab 1, DoCS",
          isLab: true,
        },
        {
          period: 3,
          subject: "Open Source Technologies",
          teacher: "Dr Naira Shah",
          room: "Lab 1, DoCS",
        },
        {
          period: 4,
          subject: "Data Communication & Networks",
          teacher: "Prof. Rumaan Bashir",
          room: "Lab 1, DoCS",
        },
        { period: "LUNCH", subject: "LUNCH", isLunch: true },
        {
          period: 5,
          subject: "Machine Learning",
          teacher: "Dr Nawaz Ali Lone",
          room: "R-24 AB-1",
        },
        {
          period: 6,
          subject: "Natural Language Processing",
          teacher: "Dr Shimu Firdoos",
          room: "R-24 AB-1",
        },
        {
          period: 7,
          subject: "Analysis and Design of Algorithms",
          teacher: "Dr Naira Shah",
          room: "R-24 AB-1",
        },
      ],
    },
    {
      day: "Tue",
      dayName: "Tuesday",
      dayOfWeek: 2,
      slots: [
        {
          period: 1,
          subject: "Data Communication & Networks",
          teacher: "Prof. Rumaan Bashir",
          room: "DoCS Lab1",
        },
        {
          period: "2-3",
          subject: "Machine Learning",
          teacher: "Dr Nawaz Ali Lone",
          room: "DoCS Lab1",
          isLab: true,
        },
        {
          period: 4,
          subject: "Computer Fundamentals",
          teacher: "Dr Nawaz Ali Lone",
          room: "R-24 AB-1",
        },
        { period: "LUNCH", subject: "LUNCH", isLunch: true },
        {
          period: 5,
          subject: "Full Stack Development",
          teacher: "Dr Farooq Ayoub",
          room: "R-24 AB-1",
        },
        {
          period: 6,
          subject: "Analysis and Design of Algorithms",
          teacher: "Dr Naira Shah",
          room: "R-24 AB-1",
        },
        {
          period: 7,
          subject: "Bioinformatics",
          teacher: "Dr Najmu Nissa",
          room: "R-24 AB-1",
        },
      ],
    },
    {
      day: "Wed",
      dayName: "Wednesday",
      dayOfWeek: 3,
      slots: [
        {
          period: 1,
          subject: "Machine Learning",
          teacher: "Dr Nawaz Ali Lone",
          room: "DoCS Lab1",
        },
        {
          period: "2-3",
          subject: "Open Source Technologies",
          teacher: "Dr Naira Shah",
          room: "DoCS Lab1",
          isLab: true,
        },
        {
          period: 4,
          subject: "Computer Fundamentals",
          teacher: "Dr Nawaz Ali Lone",
          room: "R-24 AB-1",
        },
        { period: "LUNCH", subject: "LUNCH", isLunch: true },
        {
          period: 5,
          subject: "Full Stack Development",
          teacher: "Dr Farooq Ayoub",
          room: "R-24 AB-1",
        },
        {
          period: 6,
          subject: "Analysis and Design of Algorithms",
          teacher: "Dr Naira Shah",
          room: "R-24 AB-1",
        },
        {
          period: 7,
          subject: "Bioinformatics / NLP (Split)",
          teacher: "Dr Najmu Nissa / Dr Shimu Firdoos",
          room: "Room-2 AB IV / R-24 AB-1",
          isSplit: true,
          splitOptions: [
            {
              subject: "Bioinformatics",
              teacher: "Dr Najmu Nissa",
              room: "Room-2 AB IV",
            },
            {
              subject: "Natural Language Processing",
              teacher: "Dr Shimu Firdoos",
              room: "R-24 AB-1",
            },
          ],
        },
      ],
    },
    {
      day: "Thu",
      dayName: "Thursday",
      dayOfWeek: 4,
      slots: [
        {
          period: "1-2",
          subject: "Machine Learning",
          teacher: "Dr Nawaz Ali Lone",
          room: "Lab 1, DoCS",
          isLab: true,
        },
        {
          period: 3,
          subject: "Data Communication & Networks",
          teacher: "Prof. Rumaan Bashir",
          room: "Lab 1, DoCS",
        },
        {
          period: 4,
          subject: "Computer Networks",
          teacher: "Dr Syed Mohsin Saif",
          room: "R-24 AB-1",
        },
        { period: "LUNCH", subject: "LUNCH", isLunch: true },
        {
          period: 5,
          subject: "Bioinformatics",
          teacher: "Dr Najmu Nissa",
          room: "Sp Room-2 AB IV",
        },
        {
          period: 6,
          subject: "Machine Learning",
          teacher: "Dr Nawaz Ali Lone",
          room: "R-24 AB-1",
        },
        {
          period: 7,
          subject: "Analysis and Design of Algorithms",
          teacher: "Dr Naira Shah",
          room: "R-24 AB-1",
        },
      ],
    },
    {
      day: "Fri",
      dayName: "Friday",
      dayOfWeek: 5,
      slots: [
        {
          period: "1-2",
          subject: "Full Stack Development",
          teacher: "Dr Farooq Ayoub",
          room: "Lab 1, DoCS",
          isLab: true,
        },
        {
          period: 3,
          subject: "Data Communication & Networks",
          teacher: "Prof. Rumaan Bashir",
          room: "DoCS Lab1",
        },
        {
          period: 4,
          subject: "Computer Networks",
          teacher: "Dr Syed Mohsin Saif",
          room: "R-24 AB-1",
        },
        { period: "LUNCH", subject: "LUNCH", isLunch: true },
        {
          period: 5,
          subject: "Natural Language Processing",
          teacher: "Dr Shimu Firdoos",
          room: "R-24 AB-1",
        },
        {
          period: 6,
          subject: "Full Stack Development",
          teacher: "Dr Farooq Ayoub",
          room: "R-24 AB-1",
        },
        {
          period: 7,
          subject: "Open Source Technologies",
          teacher: "Dr Naira Shah",
          room: "R-24 AB-1",
        },
      ],
    },
  ],
};

// =========================================================================
// 2. MIT SEMESTER 3rd (OFFICIAL TIMETABLE - AUTUMN 2026)
// =========================================================================
export const MIT_SEM3_TIMETABLE: CourseTimetable = {
  id: "MIT_SEM3",
  courseName: "MIT",
  semester: 3,
  section: "A",
  title: "Class Timetable — MIT, Semester 3rd",
  subtitle: "Autumn - 2026 — issued for the guidance of faculty and students.",
  department: "Computer Science",
  periods: MIT_SEM3_PERIODS,
  days: [
    {
      day: "Mon",
      dayName: "Monday",
      dayOfWeek: 1,
      slots: [
        {
          period: "1-2",
          subject: "AI and ML",
          teacher: "Dr Nawaz Ali Lone",
          room: "DoCS-Lab 2",
          isLab: true,
        },
        {
          period: 3,
          subject: "AI and ML",
          teacher: "Dr Nawaz Ali Lone",
          room: "Sp Room-1 AB IV",
        },
        {
          period: 4,
          subject: "Software Engineering",
          teacher: "Dr Yasir Rashid",
          room: "Room-1 AB IV",
        },
        { period: "LUNCH", subject: "LUNCH", isLunch: true },
        {
          period: 6,
          subject: "Natural Language Processing",
          teacher: "Dr Shimu Firdoos",
          room: "R-24 AB-1",
        },
        {
          period: 7,
          subject: "Analysis and Design of Algorithms",
          teacher: "Dr Naira Shah",
          room: "R-24 AB-1",
        },
      ],
    },
    {
      day: "Tue",
      dayName: "Tuesday",
      dayOfWeek: 2,
      slots: [
        {
          period: "1-2",
          subject: "Full Stack Development",
          teacher: "Dr Farooq Ayoub",
          room: "DoCS-Lab 2",
          isLab: true,
        },
        {
          period: 3,
          subject: "Software Engineering",
          teacher: "Dr Yasir Rashid",
          room: "Sp Room-1 AB IV",
        },
        { period: "LUNCH", subject: "LUNCH", isLunch: true },
        {
          period: 5,
          subject: "Full Stack Development",
          teacher: "Dr Farooq Ayoub",
          room: "Sp Room-1 AB IV",
        },
        {
          period: 6,
          subject: "Analysis and Design of Algorithms",
          teacher: "Dr Naira Shah",
          room: "R-24 AB-1",
        },
        {
          period: 7,
          subject: "Natural Language Processing",
          teacher: "Dr Shimu Firdoos",
          room: "R-24 AB-1",
        },
      ],
    },
    {
      day: "Wed",
      dayName: "Wednesday",
      dayOfWeek: 3,
      slots: [
        {
          period: "1-2",
          subject: "Full Stack Development",
          teacher: "Dr Farooq Ayoub",
          room: "DoCS Lab2",
          isLab: true,
        },
        {
          period: 4,
          subject: "AI and ML",
          teacher: "Dr Nawaz Ali Lone",
          room: "Room-1 AB IV",
        },
        { period: "LUNCH", subject: "LUNCH", isLunch: true },
        {
          period: 5,
          subject: "Full Stack Development",
          teacher: "Dr Farooq Ayoub",
          room: "R-24 AB-1",
        },
        {
          period: 6,
          subject: "Analysis and Design of Algorithms",
          teacher: "Dr Naira Shah",
        },
        {
          period: 7,
          subject: "Natural Language Processing",
          teacher: "Dr Shimu Firdoos",
        },
      ],
    },
    {
      day: "Thu",
      dayName: "Thursday",
      dayOfWeek: 4,
      slots: [
        {
          period: "1-2",
          subject: "Java Programming",
          teacher: "Dr Shimu Firdoos",
          room: "DoCS Lab2",
          isLab: true,
        },
        {
          period: 3,
          subject: "AI and ML",
          teacher: "Dr Nawaz Ali Lone",
          room: "Sp Room-1 AB IV",
        },
        { period: "LUNCH", subject: "LUNCH", isLunch: true },
        {
          period: 5,
          subject: "Software Engineering",
          teacher: "Dr Yasir Rashid",
          room: "Sp Room-1 AB IV",
        },
        {
          period: 7,
          subject: "Analysis and Design of Algorithms",
          teacher: "Dr Naira Shah",
          room: "R-24 AB-1",
        },
      ],
    },
    {
      day: "Fri",
      dayName: "Friday",
      dayOfWeek: 5,
      slots: [
        {
          period: "1-2",
          subject: "AI and ML",
          teacher: "Dr Nawaz Ali Lone",
          room: "DoCS Lab2",
          isLab: true,
        },
        {
          period: 3,
          subject: "Java Programming",
          teacher: "Dr Shimu Firdoos",
          room: "Room-1 AB IV",
        },
        { period: "LUNCH", subject: "LUNCH", isLunch: true },
        {
          period: 5,
          subject: "Natural Language Processing",
          teacher: "Dr Shimu Firdoos",
          room: "R-24 AB-1",
        },
        {
          period: 6,
          subject: "Full Stack Development",
          teacher: "Dr Farooq Ayoub",
          room: "R-24 AB-1",
        },
        {
          period: 7,
          subject: "Software Engineering",
          teacher: "Dr Yasir Rashid",
          room: "Sp Room-1 AB IV",
        },
      ],
    },
  ],
};

// =========================================================================
// 3. MCA / MIT SEMESTER 1st (PREVIOUS TIMETABLE)
// =========================================================================
export const MCA_SEM1_TIMETABLE: CourseTimetable = {
  id: "MCA_SEM1",
  courseName: "MCA / MIT",
  semester: 1,
  section: "A",
  title: "Class Timetable — MCA / MIT, Semester 1st",
  subtitle: "Department of Computer Science — Academic Year 2026",
  department: "Computer Science",
  periods: CS_DEPARTMENT_PERIODS,
  days: [
    {
      day: "Mon",
      dayName: "Monday",
      dayOfWeek: 1,
      slots: [
        { period: 1, subject: "Computer Organisation and Architecture", teacher: "Dr Shafia", room: "R-24 AB-1" },
        { period: 2, subject: "Programming Concepts in C/C++", teacher: "Dr Shabana N. Rasool", room: "R-24 AB-1" },
        { period: 3, subject: "Discrete Mathematics", teacher: "Dr. Umar Mir", room: "R-24 AB-1" },
        { period: 4, subject: "Information and Communications Technology", teacher: "Dr Mujtaba A Qureshi", room: "R-24 AB-1" },
        { period: "LUNCH", subject: "LUNCH", isLunch: true },
        { period: 5, subject: "Database Management System", teacher: "Dr Yasir Rashid", room: "DoCS Lab1" },
        { period: "6-7", subject: "Web Technologies (Lab)", teacher: "Dr Farooq Ayoub", room: "DoCS Lab1", isLab: true },
      ],
    },
    {
      day: "Tue",
      dayName: "Tuesday",
      dayOfWeek: 2,
      slots: [
        { period: 1, subject: "Database Management System", teacher: "Dr Yasir Rashid", room: "R-24 AB-1" },
        { period: 2, subject: "Advisory", teacher: "Mentor", room: "R-24 AB-1" },
        { period: 3, subject: "Web Technologies", teacher: "Dr Farooq Ayoub", room: "R-24 AB-1" },
        { period: 4, subject: "Information and Communications Technology", teacher: "Dr Mujtaba A Qureshi", room: "DoCS Lab1" },
        { period: "LUNCH", subject: "LUNCH", isLunch: true },
        { period: 5, subject: "Digital Electronics", teacher: "Dr Yasir Rashid", room: "DoCS Lab1" },
        { period: "6-7", subject: "Database Management System (Lab)", teacher: "Dr Yasir Rashid", room: "DoCS Lab1", isLab: true },
      ],
    },
    {
      day: "Wed",
      dayName: "Wednesday",
      dayOfWeek: 3,
      slots: [
        { period: 1, subject: "Digital Electronics", teacher: "Dr Yasir Rashid", room: "R-24 AB-1" },
        { period: 2, subject: "Discrete Mathematics", teacher: "Dr. Umar Mir", room: "R-24 AB-1" },
        { period: 3, subject: "Database Management System", teacher: "Dr Yasir Rashid", room: "R-24 AB-1" },
        { period: 4, subject: "Programming Concepts in C/C++", teacher: "Dr Shabana N. Rasool", room: "DoCS Lab1" },
        { period: "LUNCH", subject: "LUNCH", isLunch: true },
        { period: 5, subject: "Computer Organisation and Architecture", teacher: "Dr Shafia", room: "DoCS Lab1" },
        { period: "6-7", subject: "Programming Concepts in C/C++ (Lab)", teacher: "Dr Shabana N. Rasool", room: "DoCS Lab1", isLab: true },
      ],
    },
    {
      day: "Thu",
      dayName: "Thursday",
      dayOfWeek: 4,
      slots: [
        { period: 1, subject: "Discrete Mathematics", teacher: "Dr. Umar Mir", room: "R-24 AB-1" },
        { period: 2, subject: "Web Technologies", teacher: "Dr Farooq Ayoub", room: "R-24 AB-1" },
        { period: 3, subject: "Computer Organisation and Architecture", teacher: "Dr Shafia", room: "R-24 AB-1" },
        { period: 4, subject: "Advisory", teacher: "Mentor", room: "R-24 AB-1" },
        { period: "LUNCH", subject: "LUNCH", isLunch: true },
        { period: 5, subject: "LIBRARY", teacher: "Librarian", room: "Central Library" },
        { period: "6-7", subject: "Database Management System (Lab)", teacher: "Dr Yasir Rashid", room: "DoCS Lab1", isLab: true },
      ],
    },
    {
      day: "Fri",
      dayName: "Friday",
      dayOfWeek: 5,
      slots: [
        { period: 1, subject: "Computer Organisation and Architecture", teacher: "Dr Shafia", room: "R-24 AB-1" },
        { period: 2, subject: "Digital Electronics", teacher: "Dr Yasir Rashid", room: "R-24 AB-1" },
        { period: 3, subject: "Programming Concepts in C/C++", teacher: "Dr Shabana N. Rasool", room: "R-24 AB-1" },
        { period: 4, subject: "Discrete Mathematics", teacher: "Dr. Umar Mir", room: "DoCS Lab1" },
        { period: "LUNCH", subject: "LUNCH", isLunch: true },
        { period: 5, subject: "Computer Club", teacher: "Club Coordinator", room: "DoCS Lab1" },
        { period: "6-7", subject: "Programming Concepts in C/C++ (Lab)", teacher: "Dr Shabana N. Rasool", room: "DoCS Lab1", isLab: true },
      ],
    },
  ],
};

// ============================================================================
// 4. FYUGP — SEMESTER 3RD OFFICIAL TIMETABLE (Autumn 2026)
// ============================================================================
export const FYUGP_SEM3_TIMETABLE: CourseTimetable = {
  id: "FYUGP_SEM3",
  courseName: "FYUGP",
  semester: 3,
  section: "A",
  title: "Class Timetable — FYUGP, Semester 3rd",
  subtitle: "Autumn – 2026 — issued for the guidance of faculty and students.",
  department: "Computer Science",
  periods: CS_DEPARTMENT_PERIODS,
  days: [
    {
      day: "Mon",
      dayName: "Monday",
      dayOfWeek: 1,
      slots: [
        {
          period: 1,
          subject: "Data Structures-CS",
          teacher: "Prof Javaid Iqbal Bhat",
          room: "Lab 2(DoCS)",
          isLab: true,
        },
        {
          period: 4,
          subject: "Principles of AI(CS/GST)",
          teacher: "Dr Tabasum Majeed",
          room: "R-412 AB-XI",
        },
        { period: "LUNCH", subject: "LUNCH", isLunch: true },
        {
          period: 5,
          subject: "Data Structures-AI",
          teacher: "Prof Javaid Iqbal Bhat",
          room: "Sp Room-2 AB IV",
        },
        {
          period: 7,
          subject: "Operating System",
          teacher: "Dr Shabana N. Rasool",
          room: "R-412 AB-XI",
        },
      ],
    },
    {
      day: "Tue",
      dayName: "Tuesday",
      dayOfWeek: 2,
      slots: [
        {
          period: 1,
          subject: "Data Structures-CS",
          teacher: "Prof Javaid Iqbal Bhat",
          room: "Lab 2(DoCS)",
        },
        {
          period: 4,
          subject: "Data Structures-AI",
          teacher: "Prof Javaid Iqbal Bhat",
          room: "Lab 2(DoCS)",
        },
        { period: "LUNCH", subject: "LUNCH", isLunch: true },
        {
          period: 5,
          subject: "Principles of AI(CS/GST)",
          teacher: "Dr Tabasum Majeed",
          room: "R-412 AB-XI",
        },
        {
          period: 6,
          subject: "Operating System",
          teacher: "Dr Shabana N. Rasool",
          room: "R-412 AB-XI",
        },
      ],
    },
    {
      day: "Wed",
      dayName: "Wednesday",
      dayOfWeek: 3,
      slots: [
        { period: "LUNCH", subject: "LUNCH", isLunch: true },
        {
          period: 5,
          subject: "Operating System",
          teacher: "Dr Shabana N. Rasool",
          room: "R-412 AB-XI",
        },
      ],
    },
    {
      day: "Thu",
      dayName: "Thursday",
      dayOfWeek: 4,
      slots: [
        {
          period: 1,
          subject: "Principles of AI(CS/GST)",
          teacher: "Dr Tabasum Majeed",
          room: "R-412 AB-XI",
        },
        {
          period: 3,
          subject: "Data Structures-CS",
          teacher: "Prof Javaid Iqbal Bhat",
          room: "Sp Room-2 AB IV",
        },
        {
          period: 4,
          subject: "Data Structures-AI",
          teacher: "Prof Javaid Iqbal Bhat",
          room: "Sp Room-2 AB IV",
        },
        { period: "LUNCH", subject: "LUNCH", isLunch: true },
        {
          period: 5,
          subject: "Operating System",
          teacher: "Dr Shabana N. Rasool",
          room: "R-412 AB-XI",
        },
      ],
    },
    {
      day: "Fri",
      dayName: "Friday",
      dayOfWeek: 5,
      slots: [
        {
          period: 2,
          subject: "Data Structures-AI",
          teacher: "Prof Javaid Iqbal Bhat",
          room: "DOCS Lab",
          isLab: true,
        },
        { period: "LUNCH", subject: "LUNCH", isLunch: true },
        {
          period: 5,
          subject: "Principles of AI(CS/GST)",
          teacher: "Dr Tabasum Majeed",
          room: "R-412 AB-XI",
        },
        {
          period: 6,
          subject: "Data Structures-CS",
          teacher: "Prof Javaid Iqbal Bhat",
          room: "Sp Room-2 AB IV",
        },
      ],
    },
  ],
};

// ============================================================================
// 5. FYUGP — SEMESTER 5TH OFFICIAL TIMETABLE (Autumn 2026)
// ============================================================================
export const FYUGP_SEM5_TIMETABLE: CourseTimetable = {
  id: "FYUGP_SEM5",
  courseName: "FYUGP",
  semester: 5,
  section: "A",
  title: "Class Timetable — FYUGP, Semester 5th",
  subtitle: "Autumn — 2026 — issued for the guidance of faculty and students.",
  department: "Computer Science",
  periods: CS_DEPARTMENT_PERIODS,
  days: [
    {
      day: "Mon",
      dayName: "Monday",
      dayOfWeek: 1,
      slots: [
        { period: 1, subject: "Data Analytics", teacher: "Dr Najmu Nissa", room: "R-002 SET" },
        { period: 2, subject: "Web Application Development-CS", teacher: "Dr Mujtaba A Qureshi", room: "R-002 SET" },
        { period: 3, subject: "Programming in JAVA", teacher: "Dr Shimu Firdoos", room: "R-002 SET" },
        { period: 4, subject: "Deep Learning-AI", teacher: "Faculty from CAI", room: "R-002 SET" },
        { period: "LUNCH", subject: "LUNCH", isLunch: true },
        { period: 5, subject: "Software Engineering", teacher: "Dr Shafia", room: "R-002 SET" },
        { period: 6, subject: "Deep Learning-CS", teacher: "Faculty from CAI", room: "R-002 SET" },
        { period: 7, subject: "Web Application Development-AI", teacher: "Dr Mujtaba A Qureshi", room: "R-002 SET" },
      ],
    },
    {
      day: "Tue",
      dayName: "Tuesday",
      dayOfWeek: 2,
      slots: [
        { period: 1, subject: "Web Application Development-CS", teacher: "Dr Mujtaba A Qureshi", room: "R-002 SET" },
        { period: 2, subject: "Deep Learning-AI", teacher: "Faculty from CAI", room: "R-002 SET" },
        { period: 3, subject: "Deep Learning-CS", teacher: "Faculty from CAI", room: "R-002 SET" },
        { period: 4, subject: "Data Analytics", teacher: "Dr Najmu Nissa", room: "R-002 SET" },
        { period: "LUNCH", subject: "LUNCH", isLunch: true },
        { period: 5, subject: "Software Engineering", teacher: "Dr Shafia", room: "R-002 SET" },
        { period: 6, subject: "Web Application Development-AI", teacher: "Dr Mujtaba A Qureshi", room: "R-002 SET" },
        { period: 7, subject: "LIBRARY", teacher: "Librarian", room: "Central Library" },
      ],
    },
    {
      day: "Wed",
      dayName: "Wednesday",
      dayOfWeek: 3,
      slots: [
        { period: "1-2", subject: "Programming in JAVA (Lab)", teacher: "Dr Shimu Firdoos", room: "DoCS Lab1", isLab: true },
        { period: 3, subject: "Software Engineering", teacher: "Dr Shafia", room: "R-002 SET" },
        { period: 4, subject: "Web Application Development-AI", teacher: "Dr Mujtaba A Qureshi", room: "R-002 SET" },
        { period: "LUNCH", subject: "LUNCH", isLunch: true },
        { period: 5, subject: "Web Application Development-CS", teacher: "Dr Mujtaba A Qureshi", room: "R-002 SET" },
        { period: 6, subject: "Mentor-Mentee", teacher: "Advisory / Mentor", room: "R-002 SET" },
        { period: 7, subject: "LIBRARY", teacher: "Librarian", room: "Central Library" },
      ],
    },
    {
      day: "Thu",
      dayName: "Thursday",
      dayOfWeek: 4,
      slots: [
        { period: 1, subject: "Mentor-Mentee", teacher: "Advisory / Mentor", room: "R-002 SET" },
        { period: 2, subject: "Deep Learning-AI", teacher: "Faculty from CAI", room: "R-002 SET" },
        { period: 3, subject: "Data Analytics", teacher: "Dr Najmu Nissa", room: "R-002 SET" },
        { period: 4, subject: "Programming in JAVA", teacher: "Dr Shimu Firdoos", room: "R-002 SET" },
        { period: "LUNCH", subject: "LUNCH", isLunch: true },
        { period: 5, subject: "Deep Learning-CS", teacher: "Faculty from CAI", room: "R-002 SET" },
        { period: "6-7", subject: "Web Application Development-AI (Lab)", teacher: "Dr Mujtaba A Qureshi", room: "DoCS Lab1", isLab: true },
      ],
    },
    {
      day: "Fri",
      dayName: "Friday",
      dayOfWeek: 5,
      slots: [
        { period: 1, subject: "Programming in JAVA", teacher: "Dr Shimu Firdoos", room: "R-002 SET" },
        { period: 2, subject: "Deep Learning-AI", teacher: "Faculty from CAI", room: "R-002 SET" },
        { period: 3, subject: "Deep Learning-CS", teacher: "Faculty from CAI", room: "R-002 SET" },
        { period: 4, subject: "Data Analytics", teacher: "Dr Najmu Nissa", room: "R-002 SET" },
        { period: "LUNCH", subject: "LUNCH", isLunch: true },
        { period: 5, subject: "Software Engineering", teacher: "Dr Shafia", room: "R-002 SET" },
        { period: "6-7", subject: "Web Application Development-CS (Lab)", teacher: "Dr Mujtaba A Qureshi", room: "DoCS Lab2", isLab: true },
      ],
    },
  ],
};

// Available course timetable catalog
export const ALL_COURSE_TIMETABLES: CourseTimetable[] = [
  MCA_SEM3_TIMETABLE,
  MIT_SEM3_TIMETABLE,
  FYUGP_SEM3_TIMETABLE,
  FYUGP_SEM5_TIMETABLE,
  MCA_SEM1_TIMETABLE,
];

// Helper to look up timetable by Course name and Semester
export function findCourseTimetable(courseName: string, semester: number): CourseTimetable | null {
  const cleanCourse = courseName.trim().toLowerCase();
  
  // FYUGP 3rd Sem
  if (cleanCourse.includes("fyugp") && semester === 3) {
    return FYUGP_SEM3_TIMETABLE;
  }

  // FYUGP 5th Sem
  if (cleanCourse.includes("fyugp") && semester === 5) {
    return FYUGP_SEM5_TIMETABLE;
  }

  // MIT 3rd Sem
  if (cleanCourse.includes("mit") && !cleanCourse.includes("mca") && semester === 3) {
    return MIT_SEM3_TIMETABLE;
  }

  // MCA 3rd Sem
  if ((cleanCourse.includes("mca") || cleanCourse === "mca 3rd sem") && semester === 3) {
    return MCA_SEM3_TIMETABLE;
  }

  // MCA / MIT 1st Sem
  if ((cleanCourse.includes("mca") || cleanCourse.includes("mit")) && semester === 1) {
    return MCA_SEM1_TIMETABLE;
  }

  // Fallback match in ALL_COURSE_TIMETABLES
  return ALL_COURSE_TIMETABLES.find(
    (c) => c.semester === semester && (c.courseName.toLowerCase().includes(cleanCourse) || cleanCourse.includes(c.courseName.toLowerCase()))
  ) || null;
}

// Default official timetable (MCA Semester 3rd Autumn 2026)
export const OFFICIAL_TIMETABLE = MCA_SEM3_TIMETABLE;
