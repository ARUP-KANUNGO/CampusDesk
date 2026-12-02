/*
# CampusDesk — Student Management System schema

1. New Tables
- `departments` — academic departments (name, code, description)
- `courses` — courses offered (name, code, department, duration)
- `students` — student records (student ID, name, email, phone, gender, DOB, department, course, enrollment date, academic year, status)
- `settings` — single-row app settings (institution name, academic year, student ID auto-generation options)

2. Columns & Constraints
- `departments`: id uuid pk, name text not null, code text not null unique, description text, created_at, updated_at
- `courses`: id uuid pk, name text not null, code text not null unique, department_id uuid fk -> departments(id) on delete set null, duration text not null, created_at, updated_at
- `students`: id uuid pk, student_code text not null unique, full_name text not null, email text not null unique, phone text, gender text not null, date_of_birth date, department_id uuid fk -> departments(id) on delete set null, course_id uuid fk -> courses(id) on delete set null, enrollment_date date, academic_year text, status text not null default 'Active', created_at, updated_at
- `settings`: single row enforced via unique constant column

3. Indexes
- students(full_name), students(department_id), students(course_id), students(status), courses(department_id)

4. Security
- RLS enabled on all tables
- No sign-in: single-tenant admin dashboard, policies TO anon, authenticated using (true) — data is intentionally shared
- GRANT CRUD to anon, authenticated
- settings INSERT/UPDATE policies restrict to the single settings row
*/

CREATE TABLE IF NOT EXISTS departments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  code text NOT NULL UNIQUE,
  description text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS courses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  code text NOT NULL UNIQUE,
  department_id uuid REFERENCES departments(id) ON DELETE SET NULL,
  duration text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS students (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_code text NOT NULL UNIQUE,
  full_name text NOT NULL,
  email text NOT NULL UNIQUE,
  phone text,
  gender text NOT NULL DEFAULT 'Male',
  date_of_birth date,
  department_id uuid REFERENCES departments(id) ON DELETE SET NULL,
  course_id uuid REFERENCES courses(id) ON DELETE SET NULL,
  enrollment_date date,
  academic_year text,
  status text NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Inactive')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_name text NOT NULL DEFAULT 'CampusDesk Academy',
  academic_year text NOT NULL DEFAULT '2026-27',
  auto_generate_student_id boolean NOT NULL DEFAULT true,
  student_id_prefix text NOT NULL DEFAULT 'STU',
  student_id_padding int NOT NULL DEFAULT 4,
  student_id_sequence int NOT NULL DEFAULT 1,
  single_row text NOT NULL DEFAULT 'single' UNIQUE,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_students_full_name ON students(full_name);
CREATE INDEX IF NOT EXISTS idx_students_department ON students(department_id);
CREATE INDEX IF NOT EXISTS idx_students_course ON students(course_id);
CREATE INDEX IF NOT EXISTS idx_students_status ON students(status);
CREATE INDEX IF NOT EXISTS idx_courses_department ON courses(department_id);

ALTER TABLE departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE students ENABLE ROW LEVEL SECURITY;
ALTER TABLE settings ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON departments TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON courses TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON students TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON settings TO anon, authenticated;

DROP POLICY IF EXISTS "departments_read" ON departments;
CREATE POLICY "departments_read" ON departments FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "departments_insert" ON departments;
CREATE POLICY "departments_insert" ON departments FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "departments_update" ON departments;
CREATE POLICY "departments_update" ON departments FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "departments_delete" ON departments;
CREATE POLICY "departments_delete" ON departments FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "courses_read" ON courses;
CREATE POLICY "courses_read" ON courses FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "courses_insert" ON courses;
CREATE POLICY "courses_insert" ON courses FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "courses_update" ON courses;
CREATE POLICY "courses_update" ON courses FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "courses_delete" ON courses;
CREATE POLICY "courses_delete" ON courses FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "students_read" ON students;
CREATE POLICY "students_read" ON students FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "students_insert" ON students;
CREATE POLICY "students_insert" ON students FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "students_update" ON students;
CREATE POLICY "students_update" ON students FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "students_delete" ON students;
CREATE POLICY "students_delete" ON students FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "settings_read" ON settings;
CREATE POLICY "settings_read" ON settings FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "settings_insert" ON settings;
CREATE POLICY "settings_insert" ON settings FOR INSERT TO anon, authenticated WITH CHECK (single_row = 'single');
DROP POLICY IF EXISTS "settings_update" ON settings;
CREATE POLICY "settings_update" ON settings FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (single_row = 'single');
DROP POLICY IF EXISTS "settings_delete" ON settings;
CREATE POLICY "settings_delete" ON settings FOR DELETE TO anon, authenticated USING (true);
