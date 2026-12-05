/*
# Audit trail actor attribution

1. Modified Tables
- `activity_log`: new columns `actor_id` (uuid) and `actor_email` (text),
  plus index on created_at DESC.

2. Modified Functions
- `log_student_activity()`: now records actor (auth.uid(), auth.jwt() email);
  no-op detection switched to full-row JSONB compare minus updated_at.
- `log_catalog_activity()` (new): same behaviour for `courses` and
  `departments`, label "name (code)".

3. New Triggers
- `course_activity` on courses, `department_activity` on departments
  (AFTER INSERT OR UPDATE OR DELETE, row level).

4. Security
- EXECUTE on both trigger functions revoked from PUBLIC, anon, authenticated
  (triggers invoke internally).
*/

-- 1. Record WHO made each change
ALTER TABLE activity_log
  ADD COLUMN IF NOT EXISTS actor_id uuid,
  ADD COLUMN IF NOT EXISTS actor_email text;
CREATE INDEX IF NOT EXISTS idx_activity_log_created_at ON activity_log (created_at DESC);

-- 2. Student trigger now stores the actor (same behaviour otherwise)
CREATE OR REPLACE FUNCTION log_student_activity() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE lbl text; act text; uid uuid := auth.uid(); mail text := auth.jwt() ->> 'email';
BEGIN
  IF TG_OP = 'DELETE' THEN
    lbl := OLD.full_name || ' (' || OLD.student_code || ')';
    act := 'deleted';
  ELSIF TG_OP = 'UPDATE' THEN
    IF (to_jsonb(OLD) - 'updated_at') = (to_jsonb(NEW) - 'updated_at') THEN
      RETURN NEW;
    END IF;
    lbl := NEW.full_name || ' (' || NEW.student_code || ')';
    act := 'updated';
  ELSE
    lbl := NEW.full_name || ' (' || NEW.student_code || ')';
    act := 'created';
  END IF;
  INSERT INTO activity_log (action, entity, entity_label, actor_id, actor_email)
  VALUES (act, 'student', lbl, uid, mail);
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION log_student_activity() FROM PUBLIC, anon, authenticated;

-- 3. Log course and department changes too
CREATE OR REPLACE FUNCTION log_catalog_activity() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r record; lbl text; act text; ent text;
BEGIN
  ent := CASE TG_TABLE_NAME WHEN 'courses' THEN 'course' ELSE 'department' END;
  IF TG_OP = 'DELETE' THEN
    r := OLD; act := 'deleted';
  ELSIF TG_OP = 'UPDATE' THEN
    IF (to_jsonb(OLD) - 'updated_at') = (to_jsonb(NEW) - 'updated_at') THEN
      RETURN NEW;
    END IF;
    r := NEW; act := 'updated';
  ELSE
    r := NEW; act := 'created';
  END IF;
  lbl := r.name || ' (' || r.code || ')';
  INSERT INTO activity_log (action, entity, entity_label, actor_id, actor_email)
  VALUES (act, ent, lbl, auth.uid(), auth.jwt() ->> 'email');
  RETURN r;
END $$;
REVOKE EXECUTE ON FUNCTION log_catalog_activity() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS course_activity ON courses;
CREATE TRIGGER course_activity AFTER INSERT OR UPDATE OR DELETE ON courses
FOR EACH ROW EXECUTE FUNCTION log_catalog_activity();

DROP TRIGGER IF EXISTS department_activity ON departments;
CREATE TRIGGER department_activity AFTER INSERT OR UPDATE OR DELETE ON departments
FOR EACH ROW EXECUTE FUNCTION log_catalog_activity();
