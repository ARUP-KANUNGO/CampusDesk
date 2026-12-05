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
- **Students:** searchable + sortable + paginated table; filters by department & status with reset; detail drawer; add/edit form with validation; auto-generated student IDs (STU#### format).
- **Departments:** card grid with live student/course counts.
- **Dashboard:** live stat cards, students-by-department bars, enrollment-per-year chart, recent students — all real data.

## Decisions, constraints & rationale

- **Stack deviation (important):** User requested MERN, but Bolt deploys static sites (no Node backend/MongoDB). Built equivalent on **React + Vite + Tailwind + Supabase hosted PostgreSQL**. Same pages/components/layouts/services/hooks/utils layering as requested.
- **Path alias:** `@/` → `src/`; icons: lucide-react only.
- **Service layer** as API abstraction; components free of direct DB calls.
- **Referential integrity:** deletion of courses/departments blocked when students assigned; duplicate email/student ID errors surfaced.
- **No fake auth/login screen** — focused on student management.
- **Seed data:** 4 departments, 5 courses, 24 students; auto-ID verified (STU0025).
- **Audit trail (DB-only task, no src/ changes):** migration `audit_trail_actor` added `actor_id`/`actor_email` to `activity_log`, created index on `created_at DESC`, replaced student trigger (`log_student_activity`) with no-op-update skip, added `log_catalog_activity` triggers on courses & departments; functions SECURITY DEFINER with EXECUTE revoked from PUBLIC/anon/authenticated.
- **Audit verification results:** V1–V3 pass (department lifecycle logs correct actor, no-op update skipped, anon-insert logs NULL actor without error; only RLS policy is `activity_log_admin_select` for authenticated with `is_admin()`). **V4 failed partially:** leftover table-level `GRANT SELECT ON activity_log TO anon` from original migration; harmless (RLS denies all rows to anon, verified `SET ROLE anon` → 0 rows) but flagged; proposed follow-up `REVOKE SELECT ON activity_log FROM anon;` — awaiting user approval.
- DB-only tasks: verify schema preconditions before migrations; wrap verification queries in `BEGIN; … ROLLBACK;`.

## Open questions & assumptions

- Does user want the `REVOKE SELECT ON activity_log FROM anon;` follow-up migration applied? (Offer pending.)
- Does user still want a separate traditional MERN codebase (Express/Mongoose/Render+Vercel) alongside the Supabase app? Offer remains open.
- PostgreSQL/Supabase substitution assumed acceptable given static-deployment constraint; user may push back wanting literal MERN runnable elsewhere.