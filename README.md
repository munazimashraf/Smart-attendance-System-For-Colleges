# Smart Attendance & Leave Management

Authenticated QR-code attendance for classrooms. A teacher activates a
short-lived QR code for an assigned timetable slot; an enrolled student scans
it while logged in and marks only their own account present.

## Features

- Role-based login for Admin, HOD, Teacher, and Student
- Class, teacher, room, semester, and multi-day timetable management
- Teacher QR activation restricted to assigned classes; teachers can start
  attendance whenever needed, regardless of the scheduled timetable slot
- QR rotation every three seconds, with old sessions invalidated
- Student enrollment and authenticated self-attendance
- Browser device tracking to reject one device marking multiple students in the
  same class/day
- Attendance history, leave management, dashboards, and PDF/Excel exports

## Stack

- Next.js 15, React 19, TypeScript, Tailwind CSS
- NextAuth.js with JWT sessions
- Prisma 5.7 with PostgreSQL
- `qrcode.react` and `html5-qrcode`
- jsPDF, SheetJS, and Recharts

## Quick start

Requirements: Node.js 18+ and npm.

```bash
npm install
cp .env.example .env
npm run db:seed
npm run dev
```

Open <http://localhost:3000>.

The local `.env` should contain:

```env
DATABASE_URL="postgresql://USER:PASSWORD@HOST/DATABASE?sslmode=require"
NEXTAUTH_SECRET="replace-with-a-long-random-secret"
NEXTAUTH_URL="http://localhost:3000"
```

For Vercel, create a PostgreSQL database with Neon, Supabase, or Vercel
Postgres and add its connection string as `DATABASE_URL`. The production build
applies the Prisma schema with `prisma db push`, seeds the demo accounts, and
then builds Next.js. The seed uses upserts, so redeploying is safe.

## Demo credentials

All seeded demo accounts use `Demo@123`.

| Role | Email |
| --- | --- |
| Admin | `admin@demo` |
| HOD | `hod@demo` |
| Teacher | `teacher@demo` |
| Student | `student@demo` |

## Demo walkthrough

1. Sign in as Admin and create or verify the teacher, students, class, room,
   semester, and timetable rows.
2. Ensure students are enrolled in the class.
3. Sign in as Teacher and open **QR Attendance** whenever attendance is needed.
4. Sign in as an enrolled Student on another device, open **Mark Attendance**,
   and scan the teacher's QR code.
5. Open attendance reports to verify the student's record and export it as PDF
   or Excel.

Each day/time/room combination is stored as its own timetable row, so the same
subject can be scheduled independently on multiple days.

## Validation

```bash
npm run build
```

The build generates Prisma Client, applies the schema, and runs the Next.js
production build.

## Project layout

- `src/app`: pages and API routes
- `src/components`: shared UI and QR scanner
- `src/lib`: authentication, Prisma, and API helpers
- `prisma/schema.prisma`: database schema
- `prisma/seed.ts`: demo data

## Notes

- Browsers cannot expose MAC addresses. Device IDs are therefore stored in
  local storage and used as a practical proxy-resistance measure.
- IP addresses are recorded for audit purposes but are not used to block
  attendance because an entire classroom may share one public IP.
- Set a strong, unique `NEXTAUTH_SECRET` in every deployment environment.
