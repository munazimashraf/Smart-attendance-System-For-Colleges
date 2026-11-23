# 🎓 Smart Classroom Attendance & Leave Management System

[![Next.js](https://img.shields.io/badge/Next.js-15.0-black?style=for-the-badge&logo=next.js&logoColor=white)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19.0-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0-blue?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Prisma](https://img.shields.io/badge/Prisma-5.7-2D3748?style=for-the-badge&logo=prisma&logoColor=white)](https://www.prisma.io/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.3-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-15+-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge)](https://opensource.org/licenses/MIT)

> **Enterprise-grade, proxy-resistant smart attendance platform** featuring dynamic rolling QR codes, browser device tracking, multi-role RBAC, comprehensive academic leave tracking, interactive timetable management, and automated reporting.

---

## 📑 Table of Contents

- [Overview](#-overview)
- [System Architecture](#-system-architecture)
- [Key Features](#-key-features)
  - [🛡️ Anti-Proxy & Dynamic QR Verification](#️-anti-proxy--dynamic-qr-verification)
  - [👥 Role-Based Portals (RBAC)](#-role-based-portals-rbac)
  - [📅 Timetable & Live Session Engine](#-timetable--live-session-engine)
  - [📝 Academic Leave Management](#-academic-leave-management)
  - [📊 Analytics & Export System](#-analytics--export-system)
- [Tech Stack](#-tech-stack)
- [Getting Started](#-getting-started)
  - [Prerequisites](#prerequisites)
  - [Installation](#installation)
  - [Environment Configuration](#environment-configuration)
  - [Database Setup & Seeding](#database-setup--seeding)
  - [Running the Application](#running-the-application)
- [Demo Credentials](#-demo-credentials)
- [Step-by-Step Demo Walkthrough](#-step-by-step-demo-walkthrough)
- [REST API Endpoints](#-rest-api-endpoints)
- [Project Directory Structure](#-project-directory-structure)
- [Security & Anti-Cheat Mechanisms](#-security--anti-cheat-mechanisms)
- [Deployment Guide](#-deployment-guide)
- [Contributing](#-contributing)
- [License & Author](#-license--author)

---

## 🌟 Overview

Conventional classroom roll calls consume valuable lecture time, paper registers are susceptible to forgery, and static QR codes or links are frequently shared with absent peers over chat apps.

This **Smart Attendance & Leave Management Platform** is engineered to eliminate proxy attendance while accelerating check-ins:
- **Rolling Cryptographic QR Codes**: Teachers broadcast an animated QR token that cycles every 3 seconds. Screenshots become expired immediately.
- **Device Fingerprinting**: Single-device locks prevent one student from logging attendance for other classmates using their smartphone or laptop.
- **Unified Academic Administration**: Seamless management of courses, semester allotments, teachers, timetables, and student enrollment.

---

## 🏗️ System Architecture

```
                                 ┌───────────────────────────────┐
                                 │     NextAuth.js (JWT RBAC)    │
                                 └───────────────┬───────────────┘
                                                 │
                   ┌─────────────────────────────┼─────────────────────────────┐
                   ▼                             ▼                             ▼
       ┌──────────────────────┐      ┌──────────────────────┐      ┌──────────────────────┐
       │   Student Portal     │      │   Teacher Portal     │      │   Admin / HOD Portal │
       │  • QR Scanner Checkin│      │  • Rotating QR Host  │      │  • Users & Allotments│
       │  • Attendance Stats  │      │  • Live Adjustments  │      │  • Course Management │
       │  • Leave Requests    │      │  • Leave Reviews     │      │  • Roster CSV Import │
       └──────────┬───────────┘      └──────────┬───────────┘      └──────────┬───────────┘
                  │                             │                             │
                  └───────────────────────┬─────┴─────────────────────────────┘
                                          │
                                          ▼
                      ┌────────────────────────────────────────┐
                      │    Next.js 15 App Router API Layer     │
                      │  • /api/attendance/*  • /api/users/*   │
                      │  • /api/courses/*     • /api/leave/*   │
                      └───────────────────┬────────────────────┘
                                          │
                                          ▼
                      ┌────────────────────────────────────────┐
                      │          Prisma ORM (v5.7)             │
                      └───────────────────┬────────────────────┘
                                          │
                                          ▼
                      ┌────────────────────────────────────────┐
                      │      PostgreSQL Managed Database       │
                      │  (Neon / Supabase / Self-hosted / RDS) │
                      └────────────────────────────────────────┘
```

---

## ✨ Key Features

### 🛡️ Anti-Proxy & Dynamic QR Verification
- **Rapid 3-Second Key Rotation**: The attendance broadcaster cycles short-lived session tokens every 3,000 ms. Intercepted photos or screenshots become invalid before they can be forwarded.
- **Client Device Verification**: Browser storage identifiers ensure that a single physical device cannot validate attendance for multiple student accounts in the same lecture session.
- **Audit Logging**: Every check-in captures verification method, timestamp, and client IP addresses for compliance auditing.

### 👥 Role-Based Portals (RBAC)
- **Administrator / HOD**:
  - Full system oversight with interactive dashboards.
  - User management: review student self-registrations, approve/reject accounts, edit credentials.
  - Course and class allotment engine: batch-assign or remove subjects to/from faculty members with 1-click unassign actions.
  - Course Transfer Wizard to seamlessly transition students between academic degree programs.
  - Bulk student roster import with CSV/Excel parsing.
- **Teacher / Faculty**:
  - Start one-click dynamic QR attendance sessions for assigned classes.
  - Real-time attendee counter with student name and registration numbers.
  - Post-session manual adjustments (mark absent, convert to present, add justification).
  - Review, approve, or reject student leave applications with custom notes.
- **Student**:
  - Built-in camera scanner (`html5-qrcode`) for instant self-attendance.
  - Real-time subject-wise attendance percentages with eligibility indicators.
  - Leave submission module with medical/personal categorization.
  - Weekly personalized timetable with room numbers and class status badges.

### 📅 Timetable & Live Session Engine
- Multi-day timetable scheduler supporting recurring weekly lecture blocks.
- Real-time detection of ongoing classes with countdown timers.
- Daily room customization and override capabilities.

### 📝 Academic Leave Management
- Formal leave submission workflow with date ranges and justification notes.
- Multi-status tracking: `PENDING`, `APPROVED`, `REJECTED`.
- Approved leaves automatically interface with attendance records to maintain accurate academic compliance records.

### 📊 Analytics & Export System
- Interactive data visualizations with **Recharts**.
- One-click attendance ledger exports to **PDF** (via `jspdf` & `html2canvas`) and **Excel** (via `exceljs` & `xlsx`).
- Subject-wise and student-wise aggregate reports.

---

## 💻 Tech Stack

| Domain | Technology | Description |
| :--- | :--- | :--- |
| **Framework** | [Next.js 15 (App Router)](https://nextjs.org/) | Hybrid React framework with Server Actions & API Routes |
| **Frontend UI** | [React 19](https://react.dev/), [Tailwind CSS](https://tailwindcss.com/) | Modern UI library styled with utility-first CSS |
| **Icons & Animation** | [Lucide React](https://lucide.dev/), [Framer Motion](https://www.framer.com/motion/) | Polished vector iconography and fluid micro-interactions |
| **Language** | [TypeScript 5](https://www.typescriptlang.org/) | End-to-end type safety and maintainable schemas |
| **Database & ORM** | [PostgreSQL](https://www.postgresql.org/), [Prisma 5.7](https://www.prisma.io/) | Type-safe SQL database management and migration pipeline |
| **Authentication** | [NextAuth.js (v4)](https://next-auth.js.org/) | Secure JWT session management with custom credential providers |
| **QR Code Engine** | `qrcode.react`, `html5-qrcode` | High-frequency QR generation and robust camera barcode scanning |
| **Data Exports** | `jspdf`, `exceljs`, `xlsx`, `papaparse` | Professional PDF report creation, spreadsheet generation, and CSV imports |

---

## 🚀 Getting Started

### Prerequisites

Ensure you have the following installed locally:
- **Node.js**: `v18.17.0` or higher
- **npm** or **yarn** or **pnpm**
- **PostgreSQL**: A running local instance or a managed cloud database ([Neon](https://neon.tech), [Supabase](https://supabase.com), [Aiven](https://aiven.io), or [Vercel Postgres](https://vercel.com/storage/postgres))

### Installation

1. **Clone the repository:**
   ```bash
   git clone https://github.com/munazimashraf/new-attendance.git
   cd new-attendance
   ```

2. **Install project dependencies:**
   ```bash
   npm install
   ```

### Environment Configuration

Create a local environment file by duplicating `.env.example`:

```bash
cp .env.example .env
```

Configure your `.env` variables:

```env
# PostgreSQL connection string (Direct or Pooled)
DATABASE_URL="postgresql://postgres:password@localhost:5432/smart_attendance?sslmode=prefer"

# NextAuth Configuration
NEXTAUTH_URL="http://localhost:3000"
NEXTAUTH_SECRET="generate-a-strong-secret-key-via-openssl-rand-hex-32"

# Optional Cloud API Integrations
NEXT_PUBLIC_API_URL="http://localhost:3000/api"
NEXT_PUBLIC_IMAGE_UPLOAD_LIMIT=5242880
```

> **Tip:** You can generate a secure `NEXTAUTH_SECRET` on macOS/Linux using:
> ```bash
> openssl rand -base64 32
> ```

### Database Setup & Seeding

1. **Push the Prisma schema to your database:**
   ```bash
   npm run db:push
   ```

2. **Seed the database with sample department, faculty, classes, and student accounts:**
   ```bash
   npm run db:seed
   ```

### Running the Application

Start the local development server:

```bash
npm run dev
```

Visit [http://localhost:3000](http://localhost:3000) in your browser.

---

## 🔑 Demo Credentials

All pre-seeded demo accounts use the standard password: `Demo@123`

| Role | Email Address | Default Password | Primary Function |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin@demo` | `Demo@123` | Full access, user verification, system-wide configuration |
| **HOD** | `hod@demo` | `Demo@123` | Department management, course allotting, timetable sync |
| **Teacher** | `teacher@demo` | `Demo@123` | QR attendance broadcasting, manual adjustments, leave review |
| **Student** | `student@demo` | `Demo@123` | QR code scanning, personalized attendance overview, leave filing |

*(Official domain-formatted accounts like `admin@iust.ac.in`, `hod@iust.ac.in`, and faculty emails are also seeded).*

---

## 🧪 Step-by-Step Demo Walkthrough

1. **Host an Attendance Session**:
   - Log in as **Teacher** (`teacher@demo`).
   - Navigate to **QR Attendance** in the navigation bar.
   - Select an assigned class and click **Start Session**.
   - Observe the live rotating QR code refreshing with dynamic countdown tokens.

2. **Mark Attendance as Student**:
   - On a separate browser window (or mobile device on the same local network), log in as **Student** (`student@demo`).
   - Navigate to **Mark Attendance**.
   - Point your camera at the teacher's screen to scan the QR code.
   - A success checkmark will confirm that attendance has been marked!

3. **Verify Anti-Proxy Protection**:
   - Attempt to capture a photograph or screenshot of the QR code and scan it after 3 seconds; notice that the expired token is safely rejected.
   - Attempting to check in from a previously verified device with a different student credentials triggers anti-proxy warnings.

4. **Review & Export Data**:
   - Log back into the **Teacher** or **Admin** portal.
   - Open **Attendance Reports** to inspect the real-time record and download a formatted **PDF** or **Excel** ledger.

---

## 🔌 REST API Endpoints

### 🔐 Authentication & Profile
| Method | Endpoint | Description | Access |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/[...nextauth]` | NextAuth authentication handler | Public |
| `POST` | `/api/auth/register` | Student self-registration | Public |
| `GET` | `/api/auth/profile` | Current session user profile | Authenticated |

### 📷 Attendance & QR Engine
| Method | Endpoint | Description | Access |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/attendance/session` | Create/start new attendance session | Teacher |
| `GET` | `/api/attendance/session/token` | Fetch dynamic rotating session token | Teacher |
| `POST` | `/api/attendance/session/scan` | Verify and mark student attendance | Student |
| `POST` | `/api/attendance/mark` | Manual attendance adjustments by faculty | Teacher/Admin |
| `GET` | `/api/attendance/stats/[id]` | Subject-wise attendance metrics | Authenticated |

### 📚 Academic Structure & Allotments
| Method | Endpoint | Description | Access |
| :--- | :--- | :--- | :--- |
| `GET` / `POST` | `/api/courses` | List all courses / Add new subject | Admin/HOD |
| `PUT` | `/api/courses` | Update subject teacher and schedule slots | Admin/HOD |
| `POST` | `/api/teachers/unassign` | Remove allotted subject from a teacher | Admin/HOD |
| `GET` / `PUT` | `/api/users/[id]` | Fetch or update user details & class allotments | Admin/HOD |
| `POST` | `/api/users/[id]/approve` | Approve student registration & auto-allot classes | Admin/HOD |
| `POST` | `/api/users/[id]/transfer-course` | Transfer student program & synchronize subjects | Admin/HOD |
| `POST` | `/api/courses/allot-timings` | Allot master timetable schedules to course | Admin/HOD |

### 📋 Leave & Reports
| Method | Endpoint | Description | Access |
| :--- | :--- | :--- | :--- |
| `GET` / `POST` | `/api/leave` | List leave requests / Submit student leave | Authenticated |
| `PUT` | `/api/leave/[leaveId]` | Approve or reject leave request | Teacher/Admin |
| `GET` | `/api/export/attendance` | Export attendance records (PDF/Excel) | Teacher/Admin |
| `POST` | `/api/import/students` | Bulk CSV student roster import | Admin/HOD |

---

## 📂 Project Directory Structure

```plaintext
new-attendance/
├── prisma/
│   ├── migrations/             # Relational migration records
│   ├── schema.prisma           # Prisma schema (Models, Relations, Enums)
│   └── seed.ts                 # Database seeding with demo accounts
├── public/
│   ├── models/                 # Neural network weight shards (face detection)
│   └── timetables/             # Reference timetable assets
├── src/
│   ├── app/                    # Next.js 15 App Router directory
│   │   ├── api/                # REST API route handlers
│   │   ├── dashboard/          # Role-based dashboard interfaces
│   │   ├── hod/                # HOD & Admin administration modules
│   │   │   ├── courses/        # Course and subject management
│   │   │   ├── manage-users/   # User allotments & approval manager
│   │   │   ├── bulk-import/    # CSV/Excel roster import
│   │   │   └── manage-classes/ # Class timetable assignments
│   │   ├── student/            # Student self-service & QR scanner
│   │   ├── teacher/            # Teacher broadcasting & reports
│   │   └── timetable/          # Interactive visual timetable viewer
│   ├── components/             # Reusable UI components
│   │   ├── layout/             # Responsive sidebar & dashboard navigation
│   │   ├── providers/          # Theme, Session, and Inactivity providers
│   │   └── qr-attendance-scanner.tsx # Camera scanning interface
│   ├── hooks/                  # Custom React client hooks
│   ├── lib/                    # Core utilities (Auth, Prisma client, Sync)
│   └── styles/                 # Global styles and Tailwind directives
├── package.json
├── tailwind.config.ts
└── tsconfig.json
```

---

## 🔒 Security & Anti-Cheat Mechanisms

1. **Short Token Time-To-Live (TTL)**:
   Session tokens expire within a 3-second window, rendering transmitted photos or remote video calls ineffective for proxy check-ins.
2. **Device Hardware Identification**:
   Client browser identifiers stored in guarded browser storage ensure that multiple enrollments cannot be validated from a single physical device in the same lecture.
3. **Role-Enforced Server Verification**:
   All mutation endpoints validate authenticated NextAuth JWT session roles at the server layer (`ADMIN`, `HOD`, `TEACHER`, `STUDENT`) before executing queries.
4. **Audit Trail**:
   IP addresses and exact timestamps are recorded alongside attendance status to assist administrative audits.

---

## ☁️ Deployment Guide

### Deploying to Vercel

1. **Push your code to GitHub:**
   ```bash
   git add .
   git commit -m "feat: complete smart attendance platform"
   git push origin main
   ```

2. **Import into Vercel:**
   - Link your GitHub repository in the [Vercel Dashboard](https://vercel.com).
   - Configure the Environment Variables:
     - `DATABASE_URL`: Your production PostgreSQL connection URI (e.g. Neon, Supabase).
     - `NEXTAUTH_URL`: Your production domain (e.g. `https://your-domain.vercel.app`).
     - `NEXTAUTH_SECRET`: A secure 32-character random string.

3. **Build & Migration Configuration:**
   The `package.json` build command automatically coordinates the Prisma database state before building:
   ```json
   "build": "prisma generate && prisma db push && prisma db seed && next build"
   ```

---

## 🤝 Contributing

Contributions, issues, and feature requests are welcome!

1. Fork the project.
2. Create your feature branch (`git checkout -b feature/AmazingFeature`).
3. Commit your changes (`git commit -m 'feat: Add some AmazingFeature'`).
4. Push to the branch (`git push origin feature/AmazingFeature`).
5. Open a Pull Request.

---

## 📄 License & Author

This project is licensed under the **MIT License** - see the [LICENSE](LICENSE) file for full details.

Developed & Maintained by **[Munazim Ashraf Bhat](https://github.com/munazimashraf)**.
