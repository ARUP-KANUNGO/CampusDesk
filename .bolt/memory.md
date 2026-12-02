# Project memory

## Product intent & audience

- **CampusDesk** – lightweight Student Management System for small colleges/educational institutions.
- Primary user: administrator managing student records via a dashboard.
- Demo-ready for placement interviewers; clean, GitHub-friendly, easy future modification.
- Avoid enterprise complexity; prioritize working full-stack CRUD with persistence.

## Brand personality & voice

- Professional SaaS dashboard tone: clean, confident, organized.
- Educational/administrative context — labels and flows should feel familiar to college staff.

## Visual design & UX direction

- **Theme:** clean light theme; professional blue/indigo accent colors.
- **Layout:** collapsible fixed sidebar (Dashboard, Students, Courses, Departments, Settings) + responsive top nav bar.
- **Components:** stat cards, clean data tables, rounded components, consistent spacing/typography.
- **Patterns:** loading spinners, empty states, error states, delete confirmation dialogs, toast notifications (react-hot-toast).
- **Responsive:** desktop/tablet/mobile breakpoints throughout.
- **Students:** searchable + sortable + paginated table; filters by department & status with reset; detail drawer; add/edit form with validation; auto-generated student IDs (STU#### format, configurable prefix/padding).
- **Departments:** card grid with live student/course counts.
- **Dashboard:** live stat cards, students-by-department bars, enrollment-per-year chart, recent students — all from real records (no hardcoded stats).

## Decisions, constraints & rationale

- **Stack deviation (important):** User requested MERN (MongoDB/Express/Node), but Bolt deploys static sites and cannot host a Node backend or MongoDB. Built equivalent separation on **React + Vite + Tailwind + Supabase hosted PostgreSQL** instead — real server-side persistence, not localStorage. Same pages/components/layouts/services/hooks/utils layering as requested.
- **Path alias:** `@/` → `src/`.
- **Icons:** lucide-react only.
- **Service layer** acts as the API abstraction (Supabase queries), keeping components free of direct DB calls.
- **Referential integrity:** deletion of courses/departments blocked when students are still assigned; duplicate email/student ID errors surfaced.
- **No fake auth/login screen** — initial version stays focused on student management.
- **Seed data:** 4 departments, 5 courses, 24 realistic students; auto-ID generation verified (STU0025).
- **RLS enabled** on Supabase tables (students, courses, departments, settings) with grants.
- Build passes type-check; project compiles cleanly.

## Open questions & assumptions

- User has not yet confirmed whether they also want a separate traditional `backend/` + `frontend/` MERN codebase (Express/Mongoose/seed/Render+Vercel guide) alongside the working Supabase app — offer remains open.
- Environment variables for API base URL / DB connection handled via platform-managed DB config rather than `.env.example` files (MERN-style env files not applicable in current static deployment).
- Assumption: PostgreSQL/Supabase substitution is acceptable given the environment constraint; user may push back wanting the literal MERN stack runnable elsewhere.