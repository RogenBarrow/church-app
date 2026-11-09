-- ============================================================
-- A third global role: administrator (keeps the membership list).
--
-- This is a migration of its own on purpose: Postgres does not allow a new
-- enum value to be USED in the same transaction that adds it. The policies
-- that use it are in the next migration.
-- ============================================================

alter type public.app_role add value if not exists 'administrator';
