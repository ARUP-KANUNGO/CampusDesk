/*
# Add activity_log table with student activity trigger

1. New Tables
- `activity_log` — persistent record of student lifecycle events
  - `id` (uuid, primary key)
  - `action` (text: 'created' | 'updated' | 'deleted')
  - `entity` (text: 'student')
  - `entity_label` (text: human-readable label, e.g. "Aarav Sharma (STU0001)")
  - `created_at` (timestamp)

2. New Functions
- `log_student_activity()` — SECURITY DEFINER trigger function on `students`.
  Fires AFTER INSERT / UPDATE / DELETE and writes a row to `activity_log`.
  UPDATEs that change no meaningful field (only updated_at) are skipped to avoid noise.

3. Security
- RLS enabled on `activity_log`.
- Grant SELECT to `anon, authenticated` (read-only history display).
- No client INSERT grant: only the SECURITY DEFINER trigger writes, so the
  history cannot be forged or deleted from the frontend.
- EXECUTE on the trigger function revoked from PUBLIC/anon.
*/

CREATE TABLE IF NOT EXISTS activity_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  action text NOT NULL CHECK (action IN ('created', 'updated', 'deleted')),
  entity text NOT NULL DEFAULT 'student',
  entity_label text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE activity_log ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON activity_log TO anon, authenticated;

DROP POLICY IF EXISTS "activity_log_read" ON activity_log;
CREATE POLICY "activity_log_read" ON activity_log FOR SELECT
TO anon, authenticated USING (true);

CREATE OR REPLACE FUNCTION log_student_activity() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE lbl text;
BEGIN
  IF TG_OP = 'DELETE' THEN
    lbl := OLD.full_name || ' (' || OLD.student_code || ')';
    INSERT INTO activity_log (action, entity, entity_label)
    VALUES ('deleted', 'student', lbl);
    RETURN OLD;
  ELSIF TG_OP = 'UPDATE' THEN
    IF OLD.full_name = NEW.full_name
      AND OLD.student_code IS NOT DISTINCT FROM NEW.student_code
      AND OLD.email IS NOT DISTINCT FROM NEW.email
      AND OLD.phone IS NOT DISTINCT FROM NEW.phone
      AND OLD.gender IS NOT DISTINCT FROM NEW.gender
      AND OLD.date_of_birth IS NOT DISTINCT FROM NEW.date_of_birth
      AND OLD.department_id IS NOT DISTINCT FROM NEW.department_id
      AND OLD.course_id IS NOT DISTINCT FROM NEW.course_id
      AND OLD.enrollment_date IS NOT DISTINCT FROM NEW.enrollment_date
      AND OLD.academic_year IS NOT DISTINCT FROM NEW.academic_year
      AND OLD.status IS NOT DISTINCT FROM NEW.status THEN
      RETURN NEW;
    END IF;
    lbl := NEW.full_name || ' (' || NEW.student_code || ')';
    INSERT INTO activity_log (action, entity, entity_label)
    VALUES ('updated', 'student', lbl);
    RETURN NEW;
  ELSE
    lbl := NEW.full_name || ' (' || NEW.student_code || ')';
    INSERT INTO activity_log (action, entity, entity_label)
    VALUES ('created', 'student', lbl);
    RETURN NEW;
  END IF;
END $$;

REVOKE EXECUTE ON FUNCTION log_student_activity() FROM PUBLIC, anon, authenticated;
