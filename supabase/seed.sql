-- CampusConnect seed data.
--
-- Run ONCE against the hosted Supabase project (SQL Editor) after migrations.
-- It is idempotent: re-running inserts nothing new.
--
-- NOTE: the official TCET branch list has not been supplied by the owner.
-- The single value below was explicitly approved ("IT") and is clearly marked
-- so it can be replaced with the authoritative list. Do NOT treat it as the
-- official college catalogue until the owner confirms it.
--
-- Skills are intentionally NOT seeded: skills are custom, typed by students
-- and recruiters at runtime (find_or_create_skills(), migration 0003).

-- ============================================================================
-- BRANCH LIST — EDITABLE TEMPLATE (owner-approved values go here)
-- Add one line per branch: (code, name). The code must be unique.
-- ============================================================================
insert into public.branches (code, name)
values ('IT', 'IT')
on conflict (code) do nothing;
-- ============================================================================
-- End of branch list. Example rows for when the owner supplies the official
-- list (remove the leading "-- " and edit):
-- insert into public.branches (code, name) values
--   ('CSE', 'Computer Science and Engineering'),
--   ('IT',  'Information Technology'),
--   ('EXTC','Electronics and Telecommunication')
-- on conflict (code) do nothing;
-- ============================================================================

-- No users, no companies, no jobs: everything else is created through the app
-- with fictitious demo data during testing.

-- ============================================================================
-- FIRST ADMIN — MANUAL STEP (run in the Supabase SQL Editor after the owner
-- has registered a normal account through the app; the sign-up trigger only
-- creates students and recruiters, so promotion is owner-only):
--
-- update public.profiles
--    set role = 'admin'
--  where email = 'owner@example.com';   -- replace with the real email
-- ============================================================================
