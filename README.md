# CampusDesk — Student Management System 

A lightweight student management dashboard for small colleges and educational institutions. Administrators can manage students, courses, and departments through a clean, responsive interface with real authentication and full database-backed persistence.

## Features

- **Authentication** — Email/password administrator sign-in. Routes are protected, and authorization is enforced by database security policies, not just the UI.
- **Dashboard** — Live statistics (total/active students, courses, departments), students-by-department chart, enrollment-per-year chart, recent students, and a recent-activity feed. All figures come from real records.
- **Students** — Full CRUD with search (name/ID/email), department & status filters, sorting, pagination, profile view, CSV export of filtered records, and auto-generated student IDs (configurable prefix/padding).
- **Courses** — Full CRUD with live enrollment counts; deletion is blocked while students are enrolled.
- **Departments** — Card grid with student/course counts; deletion is blocked while students are assigned.
- **Activity history** — Every student create/update/delete is logged automatically by a database trigger and shown on the dashboard.
- **Safety rails** — Delete confirmations, field-level form validation, duplicate email/ID prevention, loading/empty/error states, and toast notifications.

## Tech Stack

- React + Vite + Tailwind CSS + TypeScript
- Supabase (hosted PostgreSQL, authentication, row-level security)
- lucide-react (icons), react-hot-toast (notifications), react-router-dom (routing)

## Running Locally

```bash
npm install
npm run dev
```

The app reads its database connection from environment variables (see below). With a Bolt/Supabase database connected, the dev server works out of the box.

## Environment Variables

| Variable | Purpose |
| --- | --- |
| `VITE_SUPABASE_URL` | Public URL of your Supabase/Bolt database project |
| `VITE_SUPABASE_ANON_KEY` | Public anon key (safe to expose — access is controlled by row-level security) |

Copy `.env.example` to `.env` and fill in your project's values. Never put the service-role key or database password in frontend code — only the two public variables above belong in the frontend.

## Creating the First Administrator

1. Create a user in your Supabase project: **Dashboard → Authentication → Users → Add user** (email + password, auto-confirm).
2. Add the user to the admin allowlist: **Dashboard → Table Editor → `admins`** → insert a row with that user's `id` and `email`.
3. Sign in from the app's login page. Only users listed in `admins` can read or write any data — enforced by database policies.

## Database

Schema and policies are versioned under `supabase/migrations/`:

- `create_campusdesk_tables` — departments, courses, students, settings
- `create_activity_log` / `attach_student_activity_trigger` — automatic activity history
- `revoke_activity_log_writes` — history cannot be forged/deleted from the browser
- `admin_auth_lockdown` — admin allowlist + all policies scoped to administrators

## Scripts

```bash
npm run dev        # start dev server
npm run build      # production build (outputs to dist/)
npm run preview    # preview the production build
npm run typecheck  # TypeScript check
npm run lint       # ESLint
```

## Deployment

The app builds to static files and deploys to any static host (Bolt hosting, Vercel, Netlify):

1. Run `npm run build`.
2. Deploy the `dist/` folder.
3. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in the host's environment settings (on Vercel/Netlify these must be set before building, since Vite bakes them in at build time).

After deploying, add your production URL to the allowed redirect/site URLs in your Supabase auth settings so sign-in works from the live domain.

## Security Notes & Limitations

- Data access is protected by row-level security: unauthenticated users see nothing, and only allowlisted administrators can read or write records. Verified via role-based tests.
- The activity log is append-only from the application's perspective and cannot be modified through the app.
- Password changes and password-reset emails are managed in the Supabase dashboard (no custom SMTP is configured by default).
- There is a single admin role; finer-grained permissions are not implemented.
