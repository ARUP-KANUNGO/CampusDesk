/*
# Integrity and scaling fixes (database only)

1. Settings hardening
- Ensures single settings row exists; adds CHECK constraints on padding,
  sequence, and prefix format; removes DELETE policy and privilege.

2. Email normalization
- Lowercases/trims existing student emails with the activity trigger disabled,
  guards against case-only duplicates, adds case-insensitive unique index.

3. Atomic student ID generation
- BEFORE INSERT/UPDATE trigger: normalizes email/name, auto-generates unique
  student codes atomically under row lock on settings.

4. Referential integrity
- Foreign keys switched to ON DELETE RESTRICT so the DB blocks deletes.

5. Indexes
- pg_trgm extension + GIN trigram index for search; created_at and
  enrollment_date indexes.

6. Server-side counts
- SECURITY INVOKER SQL functions for department/course/dashboard counts;
  EXECUTE granted to authenticated only.
*/

-- 1. Settings hardening
INSERT INTO settings DEFAULT VALUES ON CONFLICT DO NOTHING;
ALTER TABLE settings
  ADD CONSTRAINT settings_padding_range CHECK (student_id_padding BETWEEN 3 AND 6),
  ADD CONSTRAINT settings_sequence_min CHECK (student_id_sequence >= 1),
  ADD CONSTRAINT settings_prefix_format CHECK (student_id_prefix ~ '^[A-Za-z0-9-]{1,10}$');
DROP POLICY IF EXISTS "settings_admin_delete" ON settings;
REVOKE DELETE ON settings FROM anon, authenticated;

-- 2. Normalize existing emails (activity trigger off to avoid fake "updated" log rows)
ALTER TABLE students DISABLE TRIGGER student_activity;
UPDATE students SET email = lower(btrim(email)) WHERE email <> lower(btrim(email));
ALTER TABLE students ENABLE TRIGGER student_activity;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM students GROUP BY lower(email) HAVING count(*) > 1) THEN
    RAISE EXCEPTION 'Duplicate emails differ only by case; resolve manually';
  END IF;
END $$;
CREATE UNIQUE INDEX IF NOT EXISTS students_email_lower_key ON students (lower(email));

-- 3. Atomic student ID generation + input normalization
CREATE OR REPLACE FUNCTION students_before_write() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE s settings%ROWTYPE; code text; seq_text text;
BEGIN
  NEW.email := lower(btrim(NEW.email));
  NEW.full_name := btrim(NEW.full_name);
  IF TG_OP = 'UPDATE' AND btrim(coalesce(NEW.student_code, '')) = '' THEN
    NEW.student_code := OLD.student_code;
  END IF;
  IF TG_OP = 'INSERT' AND btrim(coalesce(NEW.student_code, '')) = '' THEN
    SELECT * INTO s FROM settings WHERE single_row = 'single' FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Settings row is missing'; END IF;
    IF NOT s.auto_generate_student_id THEN
      RAISE EXCEPTION 'Student ID is required (auto-generation is disabled).';
    END IF;
    LOOP
      seq_text := s.student_id_sequence::text;
      IF length(seq_text) < s.student_id_padding THEN
        seq_text := lpad(seq_text, s.student_id_padding, '0');
      END IF;
      code := s.student_id_prefix || seq_text;
      s.student_id_sequence := s.student_id_sequence + 1;
      EXIT WHEN NOT EXISTS (SELECT 1 FROM students WHERE student_code = code);
    END LOOP;
    UPDATE settings SET student_id_sequence = s.student_id_sequence, updated_at = now()
      WHERE single_row = 'single';
    NEW.student_code := code;
  ELSE
    NEW.student_code := btrim(NEW.student_code);
  END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION students_before_write() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS trg_students_before_write ON students;
CREATE TRIGGER trg_students_before_write
BEFORE INSERT OR UPDATE ON students
FOR EACH ROW EXECUTE FUNCTION students_before_write();

-- 4. Real referential integrity (DB blocks deletes, not just the UI)
ALTER TABLE students
  DROP CONSTRAINT students_department_id_fkey,
  ADD CONSTRAINT students_department_id_fkey FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE RESTRICT,
  DROP CONSTRAINT students_course_id_fkey,
  ADD CONSTRAINT students_course_id_fkey FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE RESTRICT;
ALTER TABLE courses
  DROP CONSTRAINT courses_department_id_fkey,
  ADD CONSTRAINT courses_department_id_fkey FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE RESTRICT;

-- 5. Indexes for scale
CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA extensions;
CREATE INDEX IF NOT EXISTS idx_students_created_at ON students (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_students_enrollment_date ON students (enrollment_date);
CREATE INDEX IF NOT EXISTS idx_students_search_trgm ON students
  USING gin (full_name extensions.gin_trgm_ops, email extensions.gin_trgm_ops, student_code extensions.gin_trgm_ops);

-- 6. Server-side counts (SECURITY INVOKER on purpose: RLS still applies, never use SECURITY DEFINER here)
CREATE OR REPLACE FUNCTION get_department_counts()
RETURNS TABLE (id uuid, student_count bigint, course_count bigint)
LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT d.id,
    (SELECT count(*) FROM students s WHERE s.department_id = d.id),
    (SELECT count(*) FROM courses c WHERE c.department_id = d.id)
  FROM departments d;
$$;
CREATE OR REPLACE FUNCTION get_course_counts()
RETURNS TABLE (id uuid, student_count bigint)
LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT c.id, (SELECT count(*) FROM students s WHERE s.course_id = c.id) FROM courses c;
$$;
CREATE OR REPLACE FUNCTION get_dashboard_stats() RETURNS jsonb
LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT jsonb_build_object(
    'totalStudents', (SELECT count(*) FROM students),
    'activeStudents', (SELECT count(*) FROM students WHERE status = 'Active'),
    'totalCourses', (SELECT count(*) FROM courses),
    'totalDepartments', (SELECT count(*) FROM departments),
    'studentsByDepartment', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('name', d.name, 'count', x.cnt) ORDER BY d.name)
      FROM departments d
      CROSS JOIN LATERAL (SELECT count(*) AS cnt FROM students s WHERE s.department_id = d.id) x
    ), '[]'::jsonb),
    'enrollmentByYear', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('year', t.y, 'count', t.c) ORDER BY t.y)
      FROM (SELECT to_char(enrollment_date, 'YYYY') AS y, count(*) AS c
            FROM students WHERE enrollment_date IS NOT NULL GROUP BY 1) t
    ), '[]'::jsonb)
  );
$$;
REVOKE EXECUTE ON FUNCTION get_department_counts(), get_course_counts(), get_dashboard_stats() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION get_department_counts(), get_course_counts(), get_dashboard_stats() TO authenticated;
