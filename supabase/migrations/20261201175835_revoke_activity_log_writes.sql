/*
# Lock down activity_log writes

1. Security changes
- REVOKE INSERT, UPDATE, DELETE on `activity_log` from `anon` and `authenticated`.
- The table must be write-only via the `log_student_activity()` trigger (runs as
  the definer, bypassing RLS), so the activity history cannot be forged or erased
  from the browser. SELECT remains granted for the dashboard feed.
*/

REVOKE INSERT, UPDATE, DELETE ON activity_log FROM anon, authenticated;
