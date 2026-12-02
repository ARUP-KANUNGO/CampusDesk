/*
# Attach student activity trigger

1. Fixes
- The `log_student_activity()` function and `activity_log` table exist, but the
  trigger was never created. This migration attaches it.

2. New Triggers
- `student_activity` on `students`: AFTER INSERT OR UPDATE OR DELETE, executes
  `log_student_activity()` for each row, writing created/updated/deleted entries
  to `activity_log`.
*/

DROP TRIGGER IF EXISTS student_activity ON students;

CREATE TRIGGER student_activity
AFTER INSERT OR UPDATE OR DELETE ON students
FOR EACH ROW EXECUTE FUNCTION log_student_activity();
