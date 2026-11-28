-- CampusConnect migration 0003: checked database functions and matching.
--
-- Conventions for every function:
--   - SECURITY DEFINER only where elevated privileges are required (writes to
--     tables client roles cannot touch, or cross-user reads). Everything else
--     is SECURITY INVOKER and relies on RLS.
--   - Every function sets search_path = '' and schema-qualifies all names.
--   - Default EXECUTE is revoked; grants are explicit.
--   - Callers are re-checked inside the function body (role, is_active,
--     ownership). RLS alone is not relied on for definer functions.
--   - Errors carry stable codes (CC001..CC013, see src/types/app.ts).

-- ============================================================== eligibility =
-- Private helper holding the eligibility rules. Read-only; callable by the
-- owning student, an admin, or internally by the checked functions.
create function public.is_eligible(p_student_id uuid, p_job_id bigint)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_role    text;
  v_active  boolean;
  v_cgpa    numeric;
  v_branch  bigint;
  v_status  text;
  v_deadline date;
  v_min_cgpa numeric;
begin
  -- Privacy guard: only the student themselves (or an admin) may probe
  -- eligibility for a given student.
  if p_student_id <> auth.uid() and public.cc_role() <> 'admin' then
    raise exception 'CC005: not allowed to check another student''s eligibility';
  end if;

  select pr.role, pr.is_active
    into v_role, v_active
    from public.profiles pr
    where pr.id = p_student_id;
  if not found or not v_active or v_role <> 'student' then
    return false;
  end if;

  select j.status, j.deadline, j.min_cgpa
    into v_status, v_deadline, v_min_cgpa
    from public.jobs j
    where j.id = p_job_id;
  if not found then
    return false;
  end if;
  if v_status <> 'approved' then
    return false;  -- pending/rejected/closed jobs are not applicable
  end if;
  if v_deadline is not null and v_deadline < current_date then
    return false;
  end if;

  select sp.cgpa, sp.branch_id
    into v_cgpa, v_branch
    from public.student_profiles sp
    where sp.user_id = p_student_id;
  if v_cgpa is null then
    return false;  -- CGPA not set yet: not eligible
  end if;
  if v_min_cgpa is not null and v_cgpa < v_min_cgpa then
    return false;
  end if;

  -- Branch restriction: an empty allowed-branch list means no restriction.
  if exists (select 1 from public.job_branches jb where jb.job_id = p_job_id)
     and not exists (
       select 1 from public.job_branches jb
       where jb.job_id = p_job_id and jb.branch_id = v_branch
     ) then
    return false;
  end if;

  -- Required skills: an empty job-skill list means no restriction; the student
  -- must have every required skill.
  if exists (
    select 1 from public.job_skills js
    where js.job_id = p_job_id
      and js.is_required
      and not exists (
        select 1 from public.student_skills ss
        where ss.student_id = p_student_id and ss.skill_id = js.skill_id
      )
  ) then
    return false;
  end if;

  return true;
end;
$$;

revoke all on function public.is_eligible(uuid, bigint) from public, anon;
grant execute on function public.is_eligible(uuid, bigint) to authenticated, service_role;

-- Human-readable eligibility for the Job Details page.
-- Consumer: /student/jobs/[id] (Agent 2 brief) -> caller must be an active
-- student. SECURITY INVOKER: reads only the caller's own data and jobs visible
-- through RLS.
create function public.explain_eligibility(p_job_id bigint)
returns table (
  account_active        boolean,
  job_open              boolean,
  cgpa_ok               boolean,
  branch_allowed        boolean,
  required_skills_met   boolean,
  missing_required_skills text[],
  reasons               text[]
)
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_student uuid := auth.uid();
  v_role    text;
  v_active  boolean;
  v_cgpa    numeric;
  v_branch  bigint;
  v_status  text;
  v_deadline date;
  v_min_cgpa numeric;
  v_missing text[];
  v_reasons text[];
  v_account_active boolean := true;
  v_job_open boolean := true;
  v_cgpa_ok boolean := true;
  v_branch_allowed boolean := true;
  v_skills_met boolean := true;
begin
  if v_student is null then
    raise exception 'CC003: you must be signed in';
  end if;
  select pr.role, pr.is_active into v_role, v_active
    from public.profiles pr where pr.id = v_student;
  if not found then
    raise exception 'CC006: profile not found';
  end if;
  if not v_active then
    raise exception 'CC004: your account is disabled';
  end if;
  if v_role <> 'student' then
    raise exception 'CC005: only students can check eligibility';
  end if;

  -- Invoker RLS applies: the job must be visible to this student.
  select j.status, j.deadline, j.min_cgpa into v_status, v_deadline, v_min_cgpa
    from public.jobs j where j.id = p_job_id;
  if not found then
    raise exception 'CC006: job not found';
  end if;

  select sp.cgpa, sp.branch_id into v_cgpa, v_branch
    from public.student_profiles sp where sp.user_id = v_student;

  if v_cgpa is null then
    v_cgpa_ok := false;
    v_reasons := v_reasons || 'Set your CGPA in your profile first.';
  elsif v_min_cgpa is not null and v_cgpa < v_min_cgpa then
    v_cgpa_ok := false;
    v_reasons := v_reasons || format('Your CGPA %s is below the minimum %s.', v_cgpa, v_min_cgpa);
  end if;

  if v_status <> 'approved'
     or (v_deadline is not null and v_deadline < current_date) then
    v_job_open := false;
    v_reasons := v_reasons || 'This job is not open for applications.';
  end if;

  if exists (select 1 from public.job_branches jb where jb.job_id = p_job_id) then
    if v_branch is null or not exists (
      select 1 from public.job_branches jb
      where jb.job_id = p_job_id and jb.branch_id = v_branch
    ) then
      v_branch_allowed := false;
      v_reasons := v_reasons || 'Your branch is not in the allowed branch list.';
    end if;
  end if;

  select array_agg(s.name order by s.name)
    into v_missing
    from public.job_skills js
    join public.skills s on s.id = js.skill_id
    where js.job_id = p_job_id
      and js.is_required
      and not exists (
        select 1 from public.student_skills ss
        where ss.student_id = v_student and ss.skill_id = js.skill_id
      );

  if v_missing is not null then
    v_skills_met := false;
    v_reasons := v_reasons || format('Missing required skills: %s.', array_to_string(v_missing, ', '));
  end if;

  return query select
    v_account_active,
    v_job_open,
    v_cgpa_ok,
    v_branch_allowed,
    v_skills_met,
    coalesce(v_missing, '{}'),
    coalesce(v_reasons, '{}');
end;
$$;

revoke all on function public.explain_eligibility(bigint) from public, anon;
grant execute on function public.explain_eligibility(bigint) to authenticated;

-- =================================================================== apply ==
-- The only path to create an application. Direct inserts into applications
-- have no grant; eligibility is rechecked at application time.
create function public.apply_to_job(p_job_id bigint, p_resume_id bigint)
returns bigint
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_student uuid := auth.uid();
  v_role    text;
  v_active  boolean;
  v_id      bigint;
begin
  if v_student is null then
    raise exception 'CC003: you must be signed in';
  end if;

  select pr.role, pr.is_active into v_role, v_active
    from public.profiles pr where pr.id = v_student;
  if not found then
    raise exception 'CC006: profile not found';
  end if;
  if not v_active then
    raise exception 'CC004: your account is disabled';
  end if;
  if v_role <> 'student' then
    raise exception 'CC005: only students can apply';
  end if;

  -- The selected resume must belong to the student and be active.
  if not exists (
    select 1 from public.resumes r
    where r.id = p_resume_id
      and r.student_id = v_student
      and r.is_active
  ) then
    raise exception 'CC007: the selected resume does not belong to you or is not active';
  end if;

  if not public.is_eligible(v_student, p_job_id) then
    raise exception 'CC001: not eligible for this job';
  end if;

  if exists (
    select 1 from public.applications a
    where a.job_id = p_job_id and a.student_id = v_student
  ) then
    raise exception 'CC002: you have already applied to this job';
  end if;

  insert into public.applications (job_id, student_id, resume_id)
  values (p_job_id, v_student, p_resume_id)
  returning id into v_id;

  return v_id;
end;
$$;

revoke all on function public.apply_to_job(bigint, bigint) from public, anon;
grant execute on function public.apply_to_job(bigint, bigint) to authenticated;

-- ======================================================== application status =
-- Owner-only status transitions (approved v1 graph):
--   applied            -> shortlisted, selected, rejected
--   shortlisted        -> selected, rejected
--   interview_scheduled-> selected (only if an interview is completed),
--                         rejected
--   selected, rejected -> terminal
-- shortlisted -> interview_scheduled happens only through
-- schedule_interview(); no reverse transitions exist.
create function public.update_application_status(p_application_id bigint, p_status text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_current text;
  v_owner   uuid;
  v_role    text;
  v_active  boolean;
  v_has_completed_interview boolean;
begin
  if auth.uid() is null then
    raise exception 'CC003: you must be signed in';
  end if;
  select pr.role, pr.is_active into v_role, v_active
    from public.profiles pr where pr.id = auth.uid();
  if not found then
    raise exception 'CC006: profile not found';
  end if;
  if not v_active then
    raise exception 'CC004: your account is disabled';
  end if;
  if v_role <> 'recruiter' then
    raise exception 'CC005: only recruiters change application status';
  end if;

  if p_status not in ('applied', 'shortlisted', 'interview_scheduled',
                      'selected', 'rejected') then
    raise exception 'CC013: unknown application status';
  end if;

  select a.status, j.posted_by into v_current, v_owner
    from public.applications a
    join public.jobs j on j.id = a.job_id
    where a.id = p_application_id;
  if not found then
    raise exception 'CC006: application not found';
  end if;
  if v_owner <> auth.uid() then
    raise exception 'CC010: only the job owner can change this application';
  end if;

  if p_status = 'selected' and v_current = 'interview_scheduled' then
    select exists (
      select 1 from public.interviews i
      where i.application_id = p_application_id
        and i.status = 'completed'
    ) into v_has_completed_interview;
    if not v_has_completed_interview then
      raise exception 'CC011: an interview must be completed before selecting at this stage';
    end if;
  end if;

  if not (
    (v_current = 'applied'
      and p_status in ('shortlisted', 'selected', 'rejected'))
    or (v_current = 'shortlisted'
      and p_status in ('selected', 'rejected'))
    or (v_current = 'interview_scheduled'
      and p_status in ('selected', 'rejected'))
  ) then
    raise exception 'CC011: cannot move an application from % to %', v_current, p_status;
  end if;

  update public.applications a
    set status = p_status
    where a.id = p_application_id;
end;
$$;

revoke all on function public.update_application_status(bigint, text) from public, anon;
grant execute on function public.update_application_status(bigint, text) to authenticated;

-- ================================================================ interviews =
-- Scheduling requires a shortlisted application and a future timestamp.
-- Inserting the interview and setting the application status is atomic (one
-- transaction). Owner-only.
create function public.schedule_interview(
  p_application_id   bigint,
  p_scheduled_at     timestamptz,
  p_mode             text,
  p_location_or_link text default null,
  p_notes            text default null
)
returns bigint
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_role    text;
  v_active  boolean;
  v_owner   uuid;
  v_current text;
  v_interview_id bigint;
begin
  if auth.uid() is null then
    raise exception 'CC003: you must be signed in';
  end if;
  select pr.role, pr.is_active into v_role, v_active
    from public.profiles pr where pr.id = auth.uid();
  if not found then
    raise exception 'CC006: profile not found';
  end if;
  if not v_active then
    raise exception 'CC004: your account is disabled';
  end if;
  if v_role <> 'recruiter' then
    raise exception 'CC005: only recruiters schedule interviews';
  end if;

  if p_scheduled_at is null or p_scheduled_at <= now() then
    raise exception 'CC012: the interview time must be in the future';
  end if;
  if p_mode not in ('online', 'in_person') then
    raise exception 'CC013: unknown interview mode';
  end if;

  select a.status, j.posted_by into v_current, v_owner
    from public.applications a
    join public.jobs j on j.id = a.job_id
    where a.id = p_application_id;
  if not found then
    raise exception 'CC006: application not found';
  end if;
  if v_owner <> auth.uid() then
    raise exception 'CC010: only the job owner can schedule an interview';
  end if;
  if v_current <> 'shortlisted' then
    raise exception 'CC011: interviews can only be scheduled for shortlisted applications';
  end if;

  insert into public.interviews (application_id, scheduled_at, mode, location_or_link, notes)
  values (p_application_id, p_scheduled_at, p_mode, p_location_or_link, p_notes)
  returning id into v_interview_id;

  update public.applications a
    set status = 'interview_scheduled'
    where a.id = p_application_id;

  return v_interview_id;
end;
$$;

revoke all on function public.schedule_interview(bigint, timestamptz, text, text, text)
  from public, anon;
grant execute on function public.schedule_interview(bigint, timestamptz, text, text, text)
  to authenticated;

-- Cancelling sets the interview to cancelled and returns the application to
-- shortlisted (approved decision I1), atomically. The cancelled record is
-- retained so a new interview can be scheduled later (I2). If the application
-- already reached a terminal outcome, it is left untouched.
create function public.cancel_interview(p_interview_id bigint)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_role   text;
  v_active boolean;
  v_owner  uuid;
  v_i_status text;
  v_a_status text;
  v_application_id bigint;
begin
  if auth.uid() is null then
    raise exception 'CC003: you must be signed in';
  end if;
  select pr.role, pr.is_active into v_role, v_active
    from public.profiles pr where pr.id = auth.uid();
  if not found then
    raise exception 'CC006: profile not found';
  end if;
  if not v_active then
    raise exception 'CC004: your account is disabled';
  end if;
  if v_role <> 'recruiter' then
    raise exception 'CC005: only recruiters cancel interviews';
  end if;

  select i.application_id, i.status, a.status, j.posted_by
    into v_application_id, v_i_status, v_a_status, v_owner
    from public.interviews i
    join public.applications a on a.id = i.application_id
    join public.jobs j on j.id = a.job_id
    where i.id = p_interview_id;
  if not found then
    raise exception 'CC006: interview not found';
  end if;
  if v_owner <> auth.uid() then
    raise exception 'CC010: only the job owner can cancel this interview';
  end if;
  if v_i_status <> 'scheduled' then
    raise exception 'CC011: only a scheduled interview can be cancelled';
  end if;

  update public.interviews i
    set status = 'cancelled'
    where i.id = p_interview_id;

  if v_a_status = 'interview_scheduled' then
    update public.applications a
      set status = 'shortlisted'
      where a.id = v_application_id;
  end if;
end;
$$;

revoke all on function public.cancel_interview(bigint) from public, anon;
grant execute on function public.cancel_interview(bigint) to authenticated;

-- Owner-only completion: scheduled -> completed, only at or after the
-- scheduled time. Completing an interview never changes the application
-- status (approved decision I3).
create function public.complete_interview(p_interview_id bigint)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_role   text;
  v_active boolean;
  v_owner  uuid;
  v_i_status text;
  v_scheduled_at timestamptz;
begin
  if auth.uid() is null then
    raise exception 'CC003: you must be signed in';
  end if;
  select pr.role, pr.is_active into v_role, v_active
    from public.profiles pr where pr.id = auth.uid();
  if not found then
    raise exception 'CC006: profile not found';
  end if;
  if not v_active then
    raise exception 'CC004: your account is disabled';
  end if;
  if v_role <> 'recruiter' then
    raise exception 'CC005: only recruiters complete interviews';
  end if;

  select i.status, i.scheduled_at, j.posted_by
    into v_i_status, v_scheduled_at, v_owner
    from public.interviews i
    join public.applications a on a.id = i.application_id
    join public.jobs j on j.id = a.job_id
    where i.id = p_interview_id;
  if not found then
    raise exception 'CC006: interview not found';
  end if;
  if v_owner <> auth.uid() then
    raise exception 'CC010: only the job owner can complete this interview';
  end if;
  if v_i_status <> 'scheduled' then
    raise exception 'CC011: only a scheduled interview can be completed';
  end if;
  if v_scheduled_at > now() then
    raise exception 'CC012: the interview time has not been reached yet';
  end if;

  update public.interviews i
    set status = 'completed'
    where i.id = p_interview_id;
end;
$$;

revoke all on function public.complete_interview(bigint) from public, anon;
grant execute on function public.complete_interview(bigint) to authenticated;

-- ==================================================================== admin ==
create function public.admin_set_user_active(p_user_id uuid, p_is_active boolean)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_role text;
  v_active boolean;
begin
  if auth.uid() is null then
    raise exception 'CC003: you must be signed in';
  end if;
  select pr.role, pr.is_active into v_role, v_active
    from public.profiles pr where pr.id = auth.uid();
  if not found then
    raise exception 'CC006: profile not found';
  end if;
  if not v_active or v_role <> 'admin' then
    raise exception 'CC005: only active admins manage accounts';
  end if;
  if p_user_id = auth.uid() then
    raise exception 'CC013: you cannot change your own account state';
  end if;
  if not exists (select 1 from public.profiles pr where pr.id = p_user_id) then
    raise exception 'CC006: user not found';
  end if;

  update public.profiles pr
    set is_active = p_is_active
    where pr.id = p_user_id;
end;
$$;

revoke all on function public.admin_set_user_active(uuid, boolean) from public, anon;
grant execute on function public.admin_set_user_active(uuid, boolean) to authenticated;

-- ========================================================= company linking ==
-- Associates the caller (active recruiter) with a company. `company_id` is
-- not a writable column for client roles (audit F-2): linking is allowed only
-- when the caller created the company or the company is unclaimed, so a
-- recruiter can never take over another recruiter's company.
create function public.link_recruiter_company(p_company_id bigint)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_role    text;
  v_active  boolean;
  v_created_by uuid;
  v_claimed boolean;
begin
  if auth.uid() is null then
    raise exception 'CC003: you must be signed in';
  end if;
  select pr.role, pr.is_active into v_role, v_active
    from public.profiles pr where pr.id = auth.uid();
  if not found then
    raise exception 'CC006: profile not found';
  end if;
  if not v_active then
    raise exception 'CC004: your account is disabled';
  end if;
  if v_role <> 'recruiter' then
    raise exception 'CC005: only recruiters manage companies';
  end if;
  if p_company_id is null or p_company_id <= 0 then
    raise exception 'CC013: invalid company';
  end if;

  select c.created_by,
         exists (
           select 1 from public.recruiter_profiles rp
           where rp.company_id = c.id
         )
    into v_created_by, v_claimed
    from public.companies c
    where c.id = p_company_id;
  if not found then
    raise exception 'CC006: company not found';
  end if;
  if v_created_by <> auth.uid() and v_claimed then
    raise exception 'CC011: that company is already managed by another recruiter';
  end if;

  update public.recruiter_profiles rp
    set company_id = p_company_id
    where rp.user_id = auth.uid();
end;
$$;

revoke all on function public.link_recruiter_company(bigint) from public, anon;
grant execute on function public.link_recruiter_company(bigint) to authenticated;

-- ==================================================================== skills =
-- Custom skills: find-or-create with case/spacing normalisation. SECURITY
-- INVOKER — the insert runs under the skills_insert_active_user RLS policy,
-- so no elevated privileges are needed.
create function public.find_or_create_skills(p_names text[])
returns table (skill_id bigint, name text)
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  v_role text;
  v_active boolean;
  v_raw text;
  v_clean text;
  v_existing bigint;
begin
  if auth.uid() is null then
    raise exception 'CC003: you must be signed in';
  end if;
  select pr.role, pr.is_active into v_role, v_active
    from public.profiles pr where pr.id = auth.uid();
  if not found then
    raise exception 'CC006: profile not found';
  end if;
  if not v_active then
    raise exception 'CC004: your account is disabled';
  end if;

  for v_raw in select distinct on (lower(btrim(x))) lower(btrim(x))
                 from unnest(coalesce(p_names, '{}')) as t(x)
                 where btrim(x) <> ''
               loop
    v_clean := btrim(v_raw);
    v_existing := null;

    select s.id into v_existing
      from public.skills s
      where lower(btrim(s.name)) = v_clean
      limit 1;

    if v_existing is null then
      insert into public.skills (name) values (v_clean)
        returning id into v_existing;
    end if;

    return query select v_existing, v_clean;
  end loop;
end;
$$;

revoke all on function public.find_or_create_skills(text[]) from public, anon;
grant execute on function public.find_or_create_skills(text[]) to authenticated;

-- ================================================================== matching =
-- Deterministic skill-overlap scoring, calculated in the database:
--   score = 100 * (2*matched_required + matched_preferred)
--               / (2*total_required + total_preferred)
-- One decimal place; null when the job lists no skills (no division by zero).
-- UI rounds to the nearest integer for display (62.5 -> 63).
--
-- Agent 2 consumer mapping (all student-only routes, so callers must be
-- active students):
--   student_job_matches  -> /student/jobs (list + sort by match)
--   recommended_jobs     -> /student/dashboard (recommended jobs)
--   close_matches        -> /student/dashboard (close-match section)
--   job_match            -> /student/jobs/[id] (match score)
--   job_skill_gap        -> /student/jobs/[id], /student/skill-gaps
--   overall_skill_gap    -> /student/skill-gaps
-- Recruiters never receive candidate match data; their access to candidate
-- records stays limited to applicants for their own jobs via RLS.

create function public.student_job_matches()
returns table (
  job_id        bigint,
  title         text,
  company_name  text,
  job_type      text,
  location      text,
  salary_text   text,
  deadline      date,
  match_score   numeric,
  eligible      boolean,
  required_matched   integer,
  required_total     integer,
  preferred_matched  integer,
  preferred_total    integer
)
language sql
stable
security invoker
set search_path = ''
as $$
  with caller as (
    select pr.id
    from public.profiles pr
    where pr.id = auth.uid()
      and pr.is_active
      and pr.role = 'student'
  ),
  counts as (
    select js.job_id,
           count(*) filter (where js.is_required) as req_total,
           count(*) filter (where not js.is_required) as pref_total,
           count(*) filter (where js.is_required
             and exists (select 1 from public.student_skills ss
                         where ss.student_id = (select id from caller)
                           and ss.skill_id = js.skill_id)) as req_matched,
           count(*) filter (where not js.is_required
             and exists (select 1 from public.student_skills ss
                         where ss.student_id = (select id from caller)
                           and ss.skill_id = js.skill_id)) as pref_matched
    from public.job_skills js
    group by js.job_id
  )
  select j.id,
         j.title,
         c.name,
         j.job_type,
         j.location,
         j.salary_text,
         j.deadline,
         case
           when coalesce(k.req_total, 0) + coalesce(k.pref_total, 0) = 0 then null
           else round(
             100.0 * (2 * coalesce(k.req_matched, 0) + coalesce(k.pref_matched, 0))
                    / (2 * coalesce(k.req_total, 0) + coalesce(k.pref_total, 0)),
             1)
         end,
         public.is_eligible((select id from caller), j.id),
         coalesce(k.req_matched, 0),
         coalesce(k.req_total, 0),
         coalesce(k.pref_matched, 0),
         coalesce(k.pref_total, 0)
  from public.jobs j
  join public.companies c on c.id = j.company_id
  left join counts k on k.job_id = j.id
  cross join caller
  where j.status = 'approved'
    and (j.deadline is null or j.deadline >= current_date);
$$;

revoke all on function public.student_job_matches() from public, anon;
grant execute on function public.student_job_matches() to authenticated;

-- Open, approved, eligible jobs, best score first, then earliest deadline.
create function public.recommended_jobs()
returns table (
  job_id       bigint,
  title        text,
  company_name text,
  job_type     text,
  location     text,
  salary_text  text,
  deadline     date,
  match_score  numeric
)
language sql
stable
security invoker
set search_path = ''
as $$
  select m.job_id, m.title, m.company_name, m.job_type, m.location,
         m.salary_text, m.deadline, m.match_score
  from public.student_job_matches() m
  where m.eligible
  order by m.match_score desc nulls last, m.deadline asc nulls last;
$$;

revoke all on function public.recommended_jobs() from public, anon;
grant execute on function public.recommended_jobs() to authenticated;

-- CGPA and branch fit but at least one required skill missing.
create function public.close_matches()
returns table (
  job_id       bigint,
  title        text,
  company_name text,
  deadline     date,
  match_score  numeric,
  missing_required_skills text[]
)
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_student uuid;
  v_cgpa numeric;
  v_branch bigint;
begin
  select pr.id into v_student
    from public.profiles pr
    where pr.id = auth.uid() and pr.is_active and pr.role = 'student';
  if v_student is null then
    raise exception 'CC005: only active students can view matches';
  end if;

  select sp.cgpa, sp.branch_id into v_cgpa, v_branch
    from public.student_profiles sp where sp.user_id = v_student;

  return query
  select m.job_id, m.title, m.company_name, m.deadline, m.match_score,
         (select coalesce(array_agg(s.name order by s.name), '{}')
          from public.job_skills js
          join public.skills s on s.id = js.skill_id
          where js.job_id = m.job_id
            and js.is_required
            and not exists (
              select 1 from public.student_skills ss
              where ss.student_id = v_student and ss.skill_id = js.skill_id
            ))
  from public.student_job_matches() m
  where not m.eligible
    and m.required_total > 0
    and m.required_matched < m.required_total
    and exists (
      select 1 from public.jobs j
      where j.id = m.job_id
        and j.status = 'approved'
        and (j.deadline is null or j.deadline >= current_date)
        and (v_cgpa is not null
             and (j.min_cgpa is null or v_cgpa >= j.min_cgpa))
        and (
          not exists (select 1 from public.job_branches jb where jb.job_id = j.id)
          or (v_branch is not null and exists (
            select 1 from public.job_branches jb2
            where jb2.job_id = j.id and jb2.branch_id = v_branch
          ))
        )
    );
end;
$$;

revoke all on function public.close_matches() from public, anon;
grant execute on function public.close_matches() to authenticated;

-- Match breakdown for a single job (Job Details page).
create function public.job_match(p_job_id bigint)
returns table (
  match_score        numeric,
  required_matched   integer,
  required_total     integer,
  preferred_matched  integer,
  preferred_total    integer
)
language sql
stable
security invoker
set search_path = ''
as $$
  select m.match_score, m.required_matched, m.required_total,
         m.preferred_matched, m.preferred_total
  from public.student_job_matches() m
  where m.job_id = p_job_id;
$$;

revoke all on function public.job_match(bigint) from public, anon;
grant execute on function public.job_match(bigint) to authenticated;

-- Required and preferred skills the student lacks for one job.
create function public.job_skill_gap(p_job_id bigint)
returns table (
  skill_id   bigint,
  skill_name text,
  is_required boolean
)
language sql
stable
security invoker
set search_path = ''
as $$
  select s.id, s.name, js.is_required
  from public.job_skills js
  join public.skills s on s.id = js.skill_id
  where js.job_id = p_job_id
    and exists (
      select 1 from public.profiles pr
      where pr.id = auth.uid() and pr.is_active and pr.role = 'student'
    )
    and not exists (
      select 1 from public.student_skills ss
      where ss.student_id = auth.uid() and ss.skill_id = js.skill_id
    )
  order by js.is_required desc, s.name;
$$;

revoke all on function public.job_skill_gap(bigint) from public, anon;
grant execute on function public.job_skill_gap(bigint) to authenticated;

-- Skills most frequently missing across open approved jobs that accept the
-- student's branch (or have no branch restriction), with learning links
-- resolved by Agent 2 from the resources table.
create function public.overall_skill_gap()
returns table (
  skill_id       bigint,
  skill_name     text,
  missing_in_jobs integer,
  required_in_jobs integer
)
language sql
stable
security invoker
set search_path = ''
as $$
  with caller as (
    select sp.user_id, sp.cgpa, sp.branch_id
    from public.student_profiles sp
    join public.profiles pr on pr.id = sp.user_id
    where pr.id = auth.uid() and pr.is_active and pr.role = 'student'
  ),
  visible_jobs as (
    select j.id
    from public.jobs j
    cross join caller
    where j.status = 'approved'
      and (j.deadline is null or j.deadline >= current_date)
      and (
        not exists (select 1 from public.job_branches jb where jb.job_id = j.id)
        or (caller.branch_id is not null and exists (
          select 1 from public.job_branches jb2
          where jb2.job_id = j.id and jb2.branch_id = caller.branch_id
        ))
      )
  )
  select s.id, s.name,
         count(distinct js.job_id) filter (where true),
         count(distinct js.job_id) filter (where js.is_required)
  from public.job_skills js
  join public.skills s on s.id = js.skill_id
  join visible_jobs vj on vj.id = js.job_id
  cross join caller
  where not exists (
    select 1 from public.student_skills ss
    where ss.student_id = caller.user_id and ss.skill_id = js.skill_id
  )
  group by s.id, s.name
  order by count(distinct js.job_id) desc, s.name;
$$;

revoke all on function public.overall_skill_gap() from public, anon;
grant execute on function public.overall_skill_gap() to authenticated;
