/*
# Admin authentication: allowlist table + lockdown of all RLS policies

1. New Tables
- `admins` — allowlist of administrator accounts
  - `id` (uuid, primary key, references auth.users(id) on delete cascade)
  - `email` (text, not null, unique) — informational copy of the auth email
  - `created_at` (timestamp)

2. New Functions
- `is_admin()` — SECURITY DEFINER, stable, returns true when the current
  authenticated user's id exists in `admins`. Uses `auth.uid()`.

3. Security changes (all existing tables)
- DROP the previous open (using true) policies on departments, courses,
  students, settings.
- Recreate all policies scoped `TO authenticated` with predicate
  `(is_admin() = true)` — SELECT/INSERT/UPDATE/DELETE on all four tables.
- `activity_log` stays read-only (SELECT to authenticated admins only).
- `admins` table: no policies for anon/authenticated (fully locked; only
  service_role via the dashboard can insert). SELECT revoked from public.
- `is_admin()` execute revoked from PUBLIC/anon — postgres-free; auth.users
  JWT-based policies call it internally.

4. Notes
- Unauthenticated (anon) users now match zero policies: every read/write on
  institutional data is denied at the database level, not just the UI.
- Trigger `student_activity` continues to write `activity_log` as the table
  owner, bypassing RLS (unchanged, still cannot be forged from the browser).
*/

-- 1. Admin allowlist ---------------------------------------------------------

CREATE TABLE IF NOT EXISTS admins (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE admins ENABLE ROW LEVEL SECURITY;

-- no policies: invisible to both anon and authenticated
REVOKE ALL ON admins FROM anon, authenticated;

-- 2. is_admin() helper -------------------------------------------------------

CREATE OR REPLACE FUNCTION is_admin() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM admins WHERE id = auth.uid());
$$;

REVOKE EXECUTE ON FUNCTION is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION is_admin() TO authenticated;

-- 3. Lock all institutional tables to admins ---------------------------------

DROP POLICY IF EXISTS "departments_read" ON departments;
DROP POLICY IF EXISTS "departments_insert" ON departments;
DROP POLICY IF EXISTS "departments_update" ON departments;
DROP POLICY IF EXISTS "departments_delete" ON departments;
DROP POLICY IF EXISTS "courses_read" ON courses;
DROP POLICY IF EXISTS "courses_insert" ON courses;
DROP POLICY IF EXISTS "courses_update" ON courses;
DROP POLICY IF EXISTS "courses_delete" ON courses;
DROP POLICY IF EXISTS "students_read" ON students;
DROP POLICY IF EXISTS "students_insert" ON students;
DROP POLICY IF EXISTS "students_update" ON students;
DROP POLICY IF EXISTS "students_delete" ON students;
DROP POLICY IF EXISTS "settings_read" ON settings;
DROP POLICY IF EXISTS "settings_insert" ON settings;
DROP POLICY IF EXISTS "settings_update" ON settings;
DROP POLICY IF EXISTS "settings_delete" ON settings;
DROP POLICY IF EXISTS "activity_log_read" ON activity_log;

CREATE POLICY "departments_admin_select" ON departments FOR SELECT
TO authenticated USING (is_admin());
CREATE POLICY "departments_admin_insert" ON departments FOR INSERT
TO authenticated WITH CHECK (is_admin());
CREATE POLICY "departments_admin_update" ON departments FOR UPDATE
TO authenticated USING (is_admin()) WITH CHECK (is_admin());
CREATE POLICY "departments_admin_delete" ON departments FOR DELETE
TO authenticated USING (is_admin());

CREATE POLICY "courses_admin_select" ON courses FOR SELECT
TO authenticated USING (is_admin());
CREATE POLICY "courses_admin_insert" ON courses FOR INSERT
TO authenticated WITH CHECK (is_admin());
CREATE POLICY "courses_admin_update" ON courses FOR UPDATE
TO authenticated USING (is_admin()) WITH CHECK (is_admin());
CREATE POLICY "courses_admin_delete" ON courses FOR DELETE
TO authenticated USING (is_admin());

CREATE POLICY "students_admin_select" ON students FOR SELECT
TO authenticated USING (is_admin());
CREATE POLICY "students_admin_insert" ON students FOR INSERT
TO authenticated WITH CHECK (is_admin());
CREATE POLICY "students_admin_update" ON students FOR UPDATE
TO authenticated USING (is_admin()) WITH CHECK (is_admin());
CREATE POLICY "students_admin_delete" ON students FOR DELETE
TO authenticated USING (is_admin());

CREATE POLICY "settings_admin_select" ON settings FOR SELECT
TO authenticated USING (is_admin());
CREATE POLICY "settings_admin_insert" ON settings FOR INSERT
TO authenticated WITH CHECK (is_admin());
CREATE POLICY "settings_admin_update" ON settings FOR UPDATE
TO authenticated USING (is_admin()) WITH CHECK (is_admin());
CREATE POLICY "settings_admin_delete" ON settings FOR DELETE
TO authenticated USING (is_admin());

CREATE POLICY "activity_log_admin_select" ON activity_log FOR SELECT
TO authenticated USING (is_admin());
