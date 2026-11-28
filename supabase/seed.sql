-- CampusConnect seed data.
--
-- Run ONCE against the hosted Supabase project (SQL Editor) after migrations
-- — and re-run after any new migration that adds reference data (e.g. 0008).
-- Everything here is idempotent: re-running changes nothing that already
-- matches, and never deletes existing data.
--
-- Approved branch/division structure (owner, 2026-11-29): four branches,
-- each with exactly four divisions A-D — 16 combinations total. CE is
-- displayed simply as "CE".
--
-- Skills are intentionally NOT seeded: skills are custom, typed by students
-- and recruiters at runtime (find_or_create_skills(), migration 0003).

-- ============================================================================
-- BRANCHES — owner-approved structure
-- ============================================================================
insert into public.branches (code, name)
values
  ('IT',   'Information Technology'),
  ('AIDS', 'Artificial Intelligence and Data Science'),
  ('AIML', 'Artificial Intelligence and Machine Learning'),
  ('CE',   'CE')
on conflict (code) do update set name = excluded.name;
-- The upsert preserves the existing IT branch id (and every student
-- relationship attached to it) while normalizing its display name.

-- ============================================================================
-- DIVISIONS — A, B, C, D for each branch above (16 rows total)
-- ============================================================================
insert into public.divisions (branch_id, name)
select b.id, d.name
from public.branches b
cross join unnest (array['A', 'B', 'C', 'D']) as d (name)
where b.code in ('IT', 'AIDS', 'AIML', 'CE')
on conflict (branch_id, name) do nothing;

-- ============================================================================
-- FIRST ADMIN — MANUAL STEP (run in the Supabase SQL Editor after the owner
-- has registered a normal account through the app; the sign-up trigger only
-- creates students and recruiters, so promotion is owner-only):
--
-- update public.profiles
--    set role = 'admin'
--  where email = 'owner@example.com';   -- replace with the real email
-- ============================================================================
