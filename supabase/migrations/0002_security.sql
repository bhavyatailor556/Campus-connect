-- CampusConnect migration 0002: security.
--
-- 1. Role helpers used by RLS policies
-- 2. Least-privilege grants (default Supabase grants revoked first)
-- 3. RLS enabled on every public table + policies
-- 4. Sign-up trigger: only student/recruiter, profile rows created
-- 5. Guard triggers: job posting rules, edit-reverts-to-pending,
--    single active resume
--
-- Direct inserts/updates/deletes on applications, interviews and notifications
-- are NOT granted to client roles; the checked functions in 0003/0004 are the
-- only write paths. RLS is never disabled to work around an error.

-- ------------------------------------------------------------ role helpers --
-- SECURITY DEFINER with a fixed empty search_path and schema-qualified names.
-- They exist so policies can read profiles without recursive RLS.

create function public.cc_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select p.role from public.profiles p where p.id = auth.uid() and p.is_active
$$;

create function public.cc_is_active_user(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles x where x.id = p_user and x.is_active
  )
$$;

revoke all on function public.cc_role() from public, anon, authenticated;
grant execute on function public.cc_role() to authenticated;

revoke all on function public.cc_is_active_user(uuid) from public, anon, authenticated;
grant execute on function public.cc_is_active_user(uuid) to authenticated;

-- ------------------------------------------------------------------ grants --
revoke all on all tables in schema public from anon, authenticated;
grant usage on all sequences in schema public to authenticated;

-- The only table an anonymous visitor may read: the registration form
-- needs the branch list.
grant select on public.branches to anon;

-- Users may never modify role, is_active or email on their own profile:
-- those columns carry no UPDATE grant. The sign-up trigger inserts rows
-- as the table owner.
grant select on public.profiles to authenticated;
grant update (full_name, email_opt_in) on public.profiles to authenticated;

grant select on public.student_profiles to authenticated;
grant insert (user_id, roll_no, branch_id, cgpa, graduation_year, tenth_pct, twelfth_pct, phone)
  on public.student_profiles to authenticated;
grant update (roll_no, branch_id, cgpa, graduation_year, tenth_pct, twelfth_pct, phone)
  on public.student_profiles to authenticated;

grant select on public.recruiter_profiles to authenticated;
-- company_id is deliberately NOT writable: association happens only through
-- link_recruiter_company() (migration 0003), which blocks claiming another
-- recruiter's company (audit F-2).
grant insert (user_id, designation, phone) on public.recruiter_profiles to authenticated;
grant update (designation, phone) on public.recruiter_profiles to authenticated;

grant select on public.companies to authenticated;
grant insert (name, website, description, created_by) on public.companies to authenticated;
grant update (name, website, description) on public.companies to authenticated;

grant select on public.skills to authenticated;
grant insert (name) on public.skills to authenticated;

grant select on public.student_skills to authenticated;
grant insert (student_id, skill_id) on public.student_skills to authenticated;
grant delete on public.student_skills to authenticated;

grant select on public.resumes to authenticated;
grant insert (student_id, original_name, storage_path, is_active) on public.resumes to authenticated;
grant update (is_active, original_name) on public.resumes to authenticated;
grant delete on public.resumes to authenticated;

grant select on public.certifications to authenticated;
grant insert (student_id, title, issuer, issued_on, storage_path) on public.certifications to authenticated;
grant update (title, issuer, issued_on, storage_path) on public.certifications to authenticated;
grant delete on public.certifications to authenticated;

grant select on public.placement_drives to authenticated;
grant insert (title, drive_date, venue, description, created_by) on public.placement_drives to authenticated;
grant update (title, drive_date, venue, description) on public.placement_drives to authenticated;

grant select on public.jobs to authenticated;
grant insert (company_id, posted_by, drive_id, title, job_type, description, location,
              salary_text, min_cgpa, deadline) on public.jobs to authenticated;
grant update (company_id, drive_id, title, job_type, description, location,
              salary_text, min_cgpa, deadline, status, review_note) on public.jobs to authenticated;

grant select on public.job_branches to authenticated;
grant insert (job_id, branch_id) on public.job_branches to authenticated;
grant delete on public.job_branches to authenticated;

grant select on public.job_skills to authenticated;
grant insert (job_id, skill_id, is_required) on public.job_skills to authenticated;
grant update (is_required) on public.job_skills to authenticated;
grant delete on public.job_skills to authenticated;

-- No INSERT/UPDATE/DELETE grants: writes go through checked functions only.
grant select on public.applications to authenticated;
grant select on public.interviews to authenticated;

-- mark-as-read is the only client-side write; the email dispatcher uses the
-- admin client (service_role), which keeps its default grants.
grant select on public.notifications to authenticated;
grant update (is_read) on public.notifications to authenticated;

grant select on public.announcements to authenticated;
grant insert (title, body, audience, created_by) on public.announcements to authenticated;
grant update (title, body, audience) on public.announcements to authenticated;

grant select on public.resources to authenticated;
grant insert (title, category, url, description, skill_id, created_by) on public.resources to authenticated;
grant update (title, category, url, description, skill_id) on public.resources to authenticated;

-- --------------------------------------------------------------------- RLS --
alter table public.profiles          enable row level security;
alter table public.branches          enable row level security;
alter table public.student_profiles  enable row level security;
alter table public.companies         enable row level security;
alter table public.recruiter_profiles enable row level security;
alter table public.skills            enable row level security;
alter table public.student_skills    enable row level security;
alter table public.resumes           enable row level security;
alter table public.certifications    enable row level security;
alter table public.placement_drives  enable row level security;
alter table public.jobs              enable row level security;
alter table public.job_branches      enable row level security;
alter table public.job_skills        enable row level security;
alter table public.applications      enable row level security;
alter table public.interviews        enable row level security;
alter table public.notifications     enable row level security;
alter table public.announcements     enable row level security;
alter table public.resources         enable row level security;

-- profiles -------------------------------------------------------------------
-- Recruiters may see the profile of a student who applied to their own job.
create policy "profiles_select_own_admin_or_job_recruiter"
  on public.profiles for select to authenticated
  using (
    id = auth.uid()
    or (select public.cc_role()) = 'admin'
    or (
      (select public.cc_role()) = 'recruiter'
      and exists (
        select 1
        from public.applications a
        join public.jobs j on j.id = a.job_id
        where a.student_id = profiles.id
          and j.posted_by = auth.uid()
      )
    )
  );

create policy "profiles_update_own"
  on public.profiles for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- branches -------------------------------------------------------------------
create policy "branches_read_public"
  on public.branches for select to anon, authenticated
  using (true);

-- student_profiles -----------------------------------------------------------
create policy "student_profiles_select_own_admin_or_job_recruiter"
  on public.student_profiles for select to authenticated
  using (
    user_id = auth.uid()
    or (select public.cc_role()) = 'admin'
    or (
      (select public.cc_role()) = 'recruiter'
      and exists (
        select 1
        from public.applications a
        join public.jobs j on j.id = a.job_id
        where a.student_id = student_profiles.user_id
          and j.posted_by = auth.uid()
      )
    )
  );

create policy "student_profiles_insert_own"
  on public.student_profiles for insert to authenticated
  with check (user_id = auth.uid());

create policy "student_profiles_update_own"
  on public.student_profiles for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- recruiter_profiles ---------------------------------------------------------
create policy "recruiter_profiles_select_own_or_admin"
  on public.recruiter_profiles for select to authenticated
  using (
    user_id = auth.uid()
    or (select public.cc_role()) = 'admin'
  );

create policy "recruiter_profiles_insert_own"
  on public.recruiter_profiles for insert to authenticated
  with check (user_id = auth.uid());

create policy "recruiter_profiles_update_own"
  on public.recruiter_profiles for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- companies ------------------------------------------------------------------
create policy "companies_select_authenticated"
  on public.companies for select to authenticated
  using (true);

create policy "companies_insert_recruiter"
  on public.companies for insert to authenticated
  with check (
    created_by = auth.uid()
    and (select public.cc_role()) = 'recruiter'
  );

-- The creator or a linked recruiter may edit the company profile.
create policy "companies_update_creator_or_linked"
  on public.companies for update to authenticated
  using (
    (select public.cc_role()) = 'recruiter'
    and (
      created_by = auth.uid()
      or exists (
        select 1 from public.recruiter_profiles rp
        where rp.user_id = auth.uid()
          and rp.company_id = companies.id
      )
    )
  )
  with check (
    (select public.cc_role()) = 'recruiter'
    and (
      created_by = auth.uid()
      or exists (
        select 1 from public.recruiter_profiles rp
        where rp.user_id = auth.uid()
          and rp.company_id = companies.id
      )
    )
  );

-- skills ---------------------------------------------------------------------
-- Custom skills: any active signed-in user may add one; rows are normally
-- created through find_or_create_skills() (migration 0003).
create policy "skills_select_authenticated"
  on public.skills for select to authenticated
  using (true);

create policy "skills_insert_active_user"
  on public.skills for insert to authenticated
  with check ((select public.cc_role()) is not null);

-- student_skills -------------------------------------------------------------
create policy "student_skills_select_own_admin_or_job_recruiter"
  on public.student_skills for select to authenticated
  using (
    student_id = auth.uid()
    or (select public.cc_role()) = 'admin'
    or (
      (select public.cc_role()) = 'recruiter'
      and exists (
        select 1
        from public.applications a
        join public.jobs j on j.id = a.job_id
        where a.student_id = student_skills.student_id
          and j.posted_by = auth.uid()
      )
    )
  );

create policy "student_skills_insert_own"
  on public.student_skills for insert to authenticated
  with check (student_id = auth.uid());

create policy "student_skills_delete_own"
  on public.student_skills for delete to authenticated
  using (student_id = auth.uid());

-- resumes --------------------------------------------------------------------
-- Recruiters may see a resume only after the student submitted it
-- (applications.resume_id) for one of the recruiter's own jobs.
create policy "resumes_select_own_admin_or_job_recruiter"
  on public.resumes for select to authenticated
  using (
    student_id = auth.uid()
    or (select public.cc_role()) = 'admin'
    or (
      (select public.cc_role()) = 'recruiter'
      and exists (
        select 1
        from public.applications a
        join public.jobs j on j.id = a.job_id
        where a.resume_id = resumes.id
          and j.posted_by = auth.uid()
      )
    )
  );

create policy "resumes_insert_own"
  on public.resumes for insert to authenticated
  with check (
    student_id = auth.uid()
    and (select public.cc_role()) = 'student'
  );

create policy "resumes_update_own"
  on public.resumes for update to authenticated
  using (student_id = auth.uid())
  with check (student_id = auth.uid());

create policy "resumes_delete_own"
  on public.resumes for delete to authenticated
  using (student_id = auth.uid());

-- certifications -------------------------------------------------------------
create policy "certifications_select_own_admin_or_applicant_recruiter"
  on public.certifications for select to authenticated
  using (
    student_id = auth.uid()
    or (select public.cc_role()) = 'admin'
    or (
      (select public.cc_role()) = 'recruiter'
      and exists (
        select 1
        from public.applications a
        join public.jobs j on j.id = a.job_id
        where a.student_id = certifications.student_id
          and j.posted_by = auth.uid()
      )
    )
  );

create policy "certifications_insert_own"
  on public.certifications for insert to authenticated
  with check (
    student_id = auth.uid()
    and (select public.cc_role()) = 'student'
  );

create policy "certifications_update_own"
  on public.certifications for update to authenticated
  using (student_id = auth.uid())
  with check (student_id = auth.uid());

create policy "certifications_delete_own"
  on public.certifications for delete to authenticated
  using (student_id = auth.uid());

-- placement_drives -----------------------------------------------------------
create policy "drives_select_authenticated"
  on public.placement_drives for select to authenticated
  using (true);

create policy "drives_insert_admin"
  on public.placement_drives for insert to authenticated
  with check (
    created_by = auth.uid()
    and (select public.cc_role()) = 'admin'
  );

create policy "drives_update_admin"
  on public.placement_drives for update to authenticated
  using ((select public.cc_role()) = 'admin')
  with check ((select public.cc_role()) = 'admin');

-- jobs -----------------------------------------------------------------------
-- Students see approved jobs whose deadline is still open, plus any job they
-- applied to (so tracking survives closing/expiry). Recruiters see their own
-- jobs in every status; admins see all.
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
        or exists (
          select 1 from public.applications a
          where a.job_id = jobs.id
            and a.student_id = auth.uid()
        )
      )
    )
  );

create policy "jobs_insert_recruiter"
  on public.jobs for insert to authenticated
  with check (
    posted_by = auth.uid()
    and (select public.cc_role()) = 'recruiter'
  );

-- The jobs_guard trigger (below) enforces which columns each role may change.
create policy "jobs_update_owner_or_admin"
  on public.jobs for update to authenticated
  using (
    (
      (select public.cc_role()) = 'recruiter'
      and posted_by = auth.uid()
    )
    or (select public.cc_role()) = 'admin'
  )
  with check (
    (
      (select public.cc_role()) = 'recruiter'
      and posted_by = auth.uid()
    )
    or (select public.cc_role()) = 'admin'
  );

-- job_branches / job_skills --------------------------------------------------
-- Visibility mirrors the parent job; writes are owner-only while the job is
-- not closed (the guard trigger reverts an approved job to pending).
create policy "job_branches_select_job_visible"
  on public.job_branches for select to authenticated
  using (
    exists (
      select 1 from public.jobs j
      where j.id = job_branches.job_id
        and (
          j.posted_by = auth.uid()
          or (select public.cc_role()) = 'admin'
          or (
            (select public.cc_role()) = 'student'
            and (
              -- approved and open, or already applied to (audit F-7: tracking
              -- survives closing/expiry, criteria stay visible too)
              (j.status = 'approved'
                and (j.deadline is null or j.deadline >= current_date))
              or exists (
                select 1 from public.applications a
                where a.job_id = j.id
                  and a.student_id = auth.uid()
              )
            )
          )
        )
    )
  );

create policy "job_branches_insert_owner"
  on public.job_branches for insert to authenticated
  with check (
    exists (
      select 1 from public.jobs j
      where j.id = job_branches.job_id
        and j.posted_by = auth.uid()
        and j.status <> 'closed'
    )
  );

create policy "job_branches_delete_owner"
  on public.job_branches for delete to authenticated
  using (
    exists (
      select 1 from public.jobs j
      where j.id = job_branches.job_id
        and j.posted_by = auth.uid()
        and j.status <> 'closed'
    )
  );

create policy "job_skills_select_job_visible"
  on public.job_skills for select to authenticated
  using (
    exists (
      select 1 from public.jobs j
      where j.id = job_skills.job_id
        and (
          j.posted_by = auth.uid()
          or (select public.cc_role()) = 'admin'
          or (
            (select public.cc_role()) = 'student'
            and (
              (j.status = 'approved'
                and (j.deadline is null or j.deadline >= current_date))
              or exists (
                select 1 from public.applications a
                where a.job_id = j.id
                  and a.student_id = auth.uid()
              )
            )
          )
        )
    )
  );

create policy "job_skills_insert_owner"
  on public.job_skills for insert to authenticated
  with check (
    exists (
      select 1 from public.jobs j
      where j.id = job_skills.job_id
        and j.posted_by = auth.uid()
        and j.status <> 'closed'
    )
  );

create policy "job_skills_update_owner"
  on public.job_skills for update to authenticated
  using (
    exists (
      select 1 from public.jobs j
      where j.id = job_skills.job_id
        and j.posted_by = auth.uid()
        and j.status <> 'closed'
    )
  )
  with check (
    exists (
      select 1 from public.jobs j
      where j.id = job_skills.job_id
        and j.posted_by = auth.uid()
        and j.status <> 'closed'
    )
  );

create policy "job_skills_delete_owner"
  on public.job_skills for delete to authenticated
  using (
    exists (
      select 1 from public.jobs j
      where j.id = job_skills.job_id
        and j.posted_by = auth.uid()
        and j.status <> 'closed'
    )
  );

-- applications ---------------------------------------------------------------
-- SELECT only. Every write goes through apply_to_job() and
-- update_application_status() (migration 0003).
create policy "applications_select_own_job_owner_or_admin"
  on public.applications for select to authenticated
  using (
    student_id = auth.uid()
    or (select public.cc_role()) = 'admin'
    or (
      (select public.cc_role()) = 'recruiter'
      and exists (
        select 1 from public.jobs j
        where j.id = applications.job_id
          and j.posted_by = auth.uid()
      )
    )
  );

-- interviews -----------------------------------------------------------------
-- SELECT only. Every write goes through schedule_interview(),
-- cancel_interview() and complete_interview() (migration 0003).
create policy "interviews_select_student_job_owner_or_admin"
  on public.interviews for select to authenticated
  using (
    (select public.cc_role()) = 'admin'
    or exists (
      select 1 from public.applications a
      where a.id = interviews.application_id
        and a.student_id = auth.uid()
    )
    or exists (
      select 1
      from public.applications a
      join public.jobs j on j.id = a.job_id
      where a.id = interviews.application_id
        and j.posted_by = auth.uid()
    )
  );

-- notifications --------------------------------------------------------------
create policy "notifications_select_own"
  on public.notifications for select to authenticated
  using (user_id = auth.uid());

create policy "notifications_update_own_mark_read"
  on public.notifications for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());
-- The column grant above limits writes to is_read only.

-- announcements --------------------------------------------------------------
create policy "announcements_select_by_audience"
  on public.announcements for select to authenticated
  using (
    (select public.cc_role()) = 'admin'
    or (
      (select public.cc_role()) = 'student'
      and audience in ('all', 'students')
    )
    or (
      (select public.cc_role()) = 'recruiter'
      and audience in ('all', 'recruiters')
    )
  );

create policy "announcements_insert_admin"
  on public.announcements for insert to authenticated
  with check (
    created_by = auth.uid()
    and (select public.cc_role()) = 'admin'
  );

create policy "announcements_update_admin"
  on public.announcements for update to authenticated
  using ((select public.cc_role()) = 'admin')
  with check ((select public.cc_role()) = 'admin');

-- resources ------------------------------------------------------------------
create policy "resources_select_authenticated"
  on public.resources for select to authenticated
  using (true);

create policy "resources_insert_admin"
  on public.resources for insert to authenticated
  with check (
    created_by = auth.uid()
    and (select public.cc_role()) = 'admin'
  );

create policy "resources_update_admin"
  on public.resources for update to authenticated
  using ((select public.cc_role()) = 'admin')
  with check ((select public.cc_role()) = 'admin');

-- ------------------------------------------------------------ sign-up trigger
-- Public registration may create student or recruiter accounts only. Any
-- other (or missing) role in the sign-up metadata raises, so an admin can
-- never be created through the public flow. The first admin is assigned
-- manually by the owner in the Supabase SQL Editor (see seed.sql).
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role     text;
  v_name     text;
  v_branch   bigint;
  v_branch_raw text;
begin
  v_role := coalesce(nullif(btrim(new.raw_user_meta_data ->> 'role'), ''), '');
  if v_role not in ('student', 'recruiter') then
    raise exception 'CC005: public registration is limited to student and recruiter roles';
  end if;

  v_name := coalesce(new.raw_user_meta_data ->> 'full_name', '');
  if btrim(v_name) = '' then
    v_name := split_part(new.email, '@', 1);
  end if;

  insert into public.profiles (id, full_name, email, role)
  values (new.id, v_name, new.email, v_role);

  if v_role = 'student' then
    -- Optional branch chosen at registration. A malformed or unknown id is a
    -- client bug: fail fast instead of silently storing a wrong branch.
    v_branch_raw := new.raw_user_meta_data ->> 'branch_id';
    if v_branch_raw is not null and btrim(v_branch_raw) <> '' then
      begin
        v_branch := v_branch_raw::bigint;
      exception
        when others then
          raise exception 'CC013: branch_id metadata is not a valid id';
      end;
      if not exists (select 1 from public.branches b where b.id = v_branch) then
        raise exception 'CC006: branch_id does not match any branch';
      end if;
    end if;

    insert into public.student_profiles (user_id, branch_id)
    values (new.id, v_branch);
  else
    insert into public.recruiter_profiles (user_id)
    values (new.id);
  end if;

  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ------------------------------------------------------------- guard triggers
-- Inside triggers, client-role writes arrive as role `authenticated`; writes
-- issued by SECURITY DEFINER trigger code (this file) run as the table owner.
-- Checking current_user distinguishes the two.

-- jobs_guard: forces new jobs to pending with the caller as poster, and
-- enforces the approved job lifecycle:
--   recruiter owner: content edits, close (never reopen or edit a closed job)
--   admin:           approve/reject with review note (no content edits)
--   any content edit to an approved/rejected job returns it to pending
create function public.jobs_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if current_user <> 'authenticated' then
    return coalesce(new, old);  -- internal writes (revert triggers) pass
  end if;

  if tg_op = 'INSERT' then
    new.posted_by := auth.uid();
    new.status := 'pending';
    new.review_note := null;
    return new;
  end if;

  -- UPDATE
  if (select public.cc_role()) = 'recruiter' then
    if old.posted_by <> auth.uid() then
      raise exception 'CC010: only the job owner may change their job';
    end if;
    if old.status = 'closed' then
      raise exception 'CC011: closed jobs cannot be edited';
    end if;

    -- Content edits to a reviewed job send it back for approval.
    if old.status in ('approved', 'rejected') and (
      new.company_id  is distinct from old.company_id
      or new.drive_id    is distinct from old.drive_id
      or new.title       is distinct from old.title
      or new.job_type    is distinct from old.job_type
      or new.description is distinct from old.description
      or new.location    is distinct from old.location
      or new.salary_text is distinct from old.salary_text
      or new.min_cgpa    is distinct from old.min_cgpa
      or new.deadline    is distinct from old.deadline
    ) then
      new.status := 'pending';
    end if;

    -- Owners may only move a job to closed.
    if new.status <> old.status and new.status <> 'closed' then
      raise exception 'CC011: recruiters can only close a job (use the admin review flow otherwise)';
    end if;
    if new.status = 'closed' and new.status <> old.status then
      -- closing keeps the title etc.; clear nothing
      null;
    end if;
    return new;
  end if;

  if (select public.cc_role()) = 'admin' then
    -- Admins review: status + review_note only.
    if new.company_id  is distinct from old.company_id
      or new.drive_id     is distinct from old.drive_id
      or new.title        is distinct from old.title
      or new.job_type     is distinct from old.job_type
      or new.description  is distinct from old.description
      or new.location     is distinct from old.location
      or new.salary_text  is distinct from old.salary_text
      or new.min_cgpa     is distinct from old.min_cgpa
      or new.deadline     is distinct from old.deadline
      or new.posted_by    is distinct from old.posted_by
    then
      raise exception 'CC005: admins review jobs but do not edit their content';
    end if;

    -- Closed is terminal for admins as well (audit F-3): reopening is not an
    -- approved transition.
    if old.status = 'closed' then
      raise exception 'CC011: closed jobs cannot be reopened';
    end if;

    if new.status <> old.status
       and new.status not in ('approved', 'rejected', 'pending') then
      raise exception 'CC011: admins may set pending, approved or rejected only';
    end if;
    return new;
  end if;

  raise exception 'CC005: not allowed to modify jobs';
end;
$$;

revoke all on function public.jobs_guard() from public, anon, authenticated;

create trigger jobs_guard_trigger
  before insert or update on public.jobs
  for each row execute function public.jobs_guard();

-- job_criteria_guard: changes to a job's branch/skill criteria by the owner
-- revert an approved job to pending. INSERT/DELETE/UPDATE on job_branches and
-- job_skills; the RLS policies already restrict writes to the owner.
create function public.job_criteria_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_job_id bigint;
  v_posted_by uuid;
  v_status text;
begin
  -- NEW is unassigned on DELETE: read it only for INSERT/UPDATE (audit F-1).
  if tg_op = 'DELETE' then
    v_job_id := old.job_id;
  else
    v_job_id := new.job_id;
  end if;

  if current_user = 'authenticated' then
    select j.posted_by, j.status into v_posted_by, v_status
    from public.jobs j where j.id = v_job_id;
    if v_posted_by is null then
      raise exception 'CC006: job not found';
    end if;
    if v_posted_by <> auth.uid() then
      raise exception 'CC010: only the job owner may change job criteria';
    end if;
    if v_status = 'closed' then
      raise exception 'CC011: closed jobs cannot be edited';
    end if;

    if v_status = 'approved' then
      update public.jobs j
      set status = 'pending'
      where j.id = v_job_id and j.status = 'approved';
    end if;
  end if;

  return coalesce(new, old);
end;
$$;

revoke all on function public.job_criteria_guard() from public, anon, authenticated;

create trigger job_branches_criteria_trigger
  after insert or update or delete on public.job_branches
  for each row execute function public.job_criteria_guard();

create trigger job_skills_criteria_trigger
  after insert or update or delete on public.job_skills
  for each row execute function public.job_criteria_guard();

-- resumes_active_guard: a newly uploaded active resume deactivates the
-- previous one, keeping the one-active-resume invariant.
create function public.resumes_active_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' and new.is_active then
    update public.resumes r
    set is_active = false
    where r.student_id = new.student_id
      and r.id <> new.id
      and r.is_active;
  end if;
  return coalesce(new, old);
end;
$$;

revoke all on function public.resumes_active_guard() from public, anon, authenticated;

create trigger resumes_active_trigger
  after insert on public.resumes
  for each row execute function public.resumes_active_guard();

-- applications_touch: keep updated_at fresh on every (function-driven) change.
create function public.applications_touch()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    new.updated_at := now();
  end if;
  return coalesce(new, old);
end;
$$;

revoke all on function public.applications_touch() from public, anon, authenticated;

create trigger applications_touch_trigger
  before update on public.applications
  for each row execute function public.applications_touch();
