-- CampusConnect migration 0006: fix 42P17 infinite RLS recursion.
--
-- Root cause (audit of 0002_security.sql):
--   jobs_select_role_scoped                      student branch  -> reads applications
--   applications_select_own_job_owner_or_admin   recruiter branch -> reads jobs
-- These two policies referenced each other's tables with Row Level Security
-- applied, so policy evaluation could loop indefinitely. PostgreSQL raises
--   42P17: infinite recursion detected in policy for relation "applications"
-- Because the planner does not guarantee short-circuiting of OR branches,
-- the cycle was reachable from EVERY satellite policy that reads
-- applications/jobs (profiles, student_profiles, student_skills, resumes,
-- certifications, interviews, job_branches, job_skills) — which is why the
-- post-login profile lookup failed for all roles, including admin.
--
-- Fix (smallest safe change): extract the two cross-table predicates into
-- SECURITY DEFINER helper functions. A definer function runs as the table
-- owner, so PostgreSQL does NOT re-apply RLS to the rows it reads — this
-- breaks the cycle while keeping the authorization semantics identical.
--
-- Why this is safe (not a bypass):
--   - Each helper answers ONE boolean about the CALLER's own relationship:
--     "has auth.uid() applied to job X" / "does auth.uid() own the job of
--     application X". No rows leave the function; nothing else becomes
--     readable.
--   - Fixed `search_path = ''` with fully qualified names; the only inputs
--     are the caller's JWT-derived auth.uid() and a bigint column value —
--     no user-controlled SQL identifiers.
--   - EXECUTE is revoked from public/anon and granted to authenticated only.
--   - RLS stays enabled on all tables; every other policy, grant and rule is
--     unchanged. Semantics are byte-for-byte the same predicates, just
--     evaluated without re-entering policy recursion.

create function public.cc_student_applied_to_job(p_job_id bigint)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.applications a
    where a.job_id = p_job_id
      and a.student_id = auth.uid()
  )
$$;

revoke all on function public.cc_student_applied_to_job(bigint) from public, anon;
grant execute on function public.cc_student_applied_to_job(bigint) to authenticated;

create function public.cc_caller_owns_application_job(p_application_id bigint)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.applications a
    join public.jobs j on j.id = a.job_id
    where a.id = p_application_id
      and j.posted_by = auth.uid()
  )
$$;

revoke all on function public.cc_caller_owns_application_job(bigint) from public, anon;
grant execute on function public.cc_caller_owns_application_job(bigint) to authenticated;

-- Recreate the two policies with the definer helpers replacing the direct
-- cross-table reads. Predicates are otherwise identical to 0002.
drop policy if exists "jobs_select_role_scoped" on public.jobs;
create policy "jobs_select_role_scoped"
  on public.jobs for select to authenticated
  using (
    (select public.cc_role()) = 'admin'
    or (
      (select public.cc_role()) = 'recruiter'
      and posted_by = auth.uid()
    )
    or (
      (select public.cc_role()) = 'student'
      and (
        (
          status = 'approved'
          and (deadline is null or deadline >= current_date)
        )
        or (select public.cc_student_applied_to_job(jobs.id))
      )
    )
  );

drop policy if exists "applications_select_own_job_owner_or_admin" on public.applications;
create policy "applications_select_own_job_owner_or_admin"
  on public.applications for select to authenticated
  using (
    student_id = auth.uid()
    or (select public.cc_role()) = 'admin'
    or (
      (select public.cc_role()) = 'recruiter'
      and (select public.cc_caller_owns_application_job(applications.id))
    )
  );

-- Remaining satellite policies (profiles, student_profiles, student_skills,
-- resumes, certifications, interviews, job_branches, job_skills) still read
-- applications/jobs directly — that is now safe because both target policies
-- are leaves: they no longer query any RLS-protected table.
