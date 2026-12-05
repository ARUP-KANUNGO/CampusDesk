/*
# Revoke all anon table grants

1. Security changes
- REVOKE ALL on every table in the public schema from the `anon` role.
- The app is fully behind login: unauthenticated visitors have no table
  access. Login itself uses the auth schema and is unaffected.
- RLS policies (is_admin) remain the row-level guard for authenticated users.
*/

REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
