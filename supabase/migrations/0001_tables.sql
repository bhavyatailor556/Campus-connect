-- CampusConnect migration 0001: the 18 application tables.
--
-- Conventions (per docs/CampusConnect-System-Architecture.md):
--   - uuid      for user IDs (profiles.id joins auth.users)
--   - identity  for numeric IDs
--   - timestamptz for timestamps
--   - accounts are disabled and jobs are closed, never deleted
--
-- Value lists are approved v1 decisions (owner, 2026-11-28):
--   job_type                full_time | internship
--   interviews.mode         online | in_person
--   interviews.status       scheduled | cancelled | completed
--   applications.status     applied | shortlisted | interview_scheduled |
--                           selected | rejected
--   announcements.audience  all | students | recruiters
--   notifications.email_status  pending | sent | failed | skipped
--
-- Skills are custom: no catalogue is seeded here; rows are created on demand
-- by find_or_create_skills() (migration 0003).

-- ---------------------------------------------------------------- profiles --
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text not null default '',
  email       text not null default '',
  role        text not null
              check (role in ('student', 'recruiter', 'admin')),
  is_active   boolean not null default true,
  email_opt_in boolean not null default false,
  created_at  timestamptz not null default now()
);
comment on table public.profiles is
  'One row per auth user. role/is_active/email are protected by column-level grants; users can only edit full_name and email_opt_in.';

create table public.branches (
  id   bigint generated always as identity primary key,
  code text not null unique,
  name text not null
);
comment on table public.branches is
  'Degree branches. Seeded by supabase/seed.sql from the owner-approved list.';

create table public.student_profiles (
  user_id         uuid primary key references public.profiles (id) on delete cascade,
  roll_no         text,
  branch_id       bigint references public.branches (id),
  cgpa            numeric(4, 2) check (cgpa between 0 and 10),
  graduation_year integer,
  tenth_pct       numeric(5, 2) check (tenth_pct between 0 and 100),
  twelfth_pct     numeric(5, 2) check (twelfth_pct between 0 and 100),
  phone           text
);

create table public.companies (
  id          bigint generated always as identity primary key,
  name        text not null unique,
  website     text,
  description text,
  created_by  uuid not null references public.profiles (id)
);

create table public.recruiter_profiles (
  user_id     uuid primary key references public.profiles (id) on delete cascade,
  company_id  bigint references public.companies (id),
  designation text,
  phone       text
);

create table public.skills (
  id   bigint generated always as identity primary key,
  name text not null
);
-- Custom skills: same name in any case/spacing is the same skill.
create unique index skills_name_normalized_idx on public.skills (lower(btrim(name)));

create table public.student_skills (
  student_id uuid references public.profiles (id) on delete cascade,
  skill_id   bigint references public.skills (id) on delete cascade,
  primary key (student_id, skill_id)
);

create table public.resumes (
  id            bigint generated always as identity primary key,
  student_id    uuid not null references public.profiles (id) on delete cascade,
  original_name text not null,
  storage_path  text not null,
  is_active     boolean not null default true,
  uploaded_at   timestamptz not null default now()
);
-- Exactly one active resume per student.
create unique index resumes_one_active_per_student_idx
  on public.resumes (student_id) where is_active;
-- Lets applications enforce "the resume belongs to the applicant" via FK.
create unique index resumes_student_id_id_idx on public.resumes (student_id, id);

create table public.certifications (
  id          bigint generated always as identity primary key,
  student_id  uuid not null references public.profiles (id) on delete cascade,
  title       text not null,
  issuer      text,
  issued_on   date,
  storage_path text
);

create table public.placement_drives (
  id          bigint generated always as identity primary key,
  title       text not null,
  drive_date  date,
  venue       text,
  description text,
  created_by  uuid not null references public.profiles (id)
);

-- ------------------------------------------------------------------- jobs --
create table public.jobs (
  id          bigint generated always as identity primary key,
  company_id  bigint not null references public.companies (id),
  posted_by   uuid not null references public.profiles (id),
  drive_id    bigint references public.placement_drives (id),
  title       text not null,
  job_type    text not null check (job_type in ('full_time', 'internship')),
  description text not null,
  location    text,
  salary_text text,
  min_cgpa    numeric(4, 2) check (min_cgpa between 0 and 10),
  deadline    date,
  status      text not null default 'pending'
              check (status in ('pending', 'approved', 'rejected', 'closed')),
  review_note text,
  created_at  timestamptz not null default now()
);
comment on column public.jobs.deadline is
  'Applications stop when the deadline day has passed (compared against current_date).';

create table public.job_branches (
  job_id    bigint not null references public.jobs (id) on delete cascade,
  branch_id bigint not null references public.branches (id),
  primary key (job_id, branch_id)
);

create table public.job_skills (
  job_id      bigint not null references public.jobs (id) on delete cascade,
  skill_id    bigint not null references public.skills (id),
  is_required boolean not null default true,
  primary key (job_id, skill_id)
);

-- ---------------------------------------------------- applications & co. --
create table public.applications (
  id         bigint generated always as identity primary key,
  job_id     bigint not null references public.jobs (id),
  student_id uuid not null references public.profiles (id),
  resume_id  bigint not null references public.resumes (id),
  status     text not null default 'applied'
             check (status in ('applied', 'shortlisted', 'interview_scheduled',
                               'selected', 'rejected')),
  applied_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (job_id, student_id)
);
-- A submitted resume must belong to the applicant.
alter table public.applications
  add constraint applications_resume_belongs_to_student_fkey
  foreign key (student_id, resume_id)
  references public.resumes (student_id, id);

create table public.interviews (
  id               bigint generated always as identity primary key,
  application_id   bigint not null references public.applications (id) on delete cascade,
  scheduled_at     timestamptz not null,
  mode             text not null check (mode in ('online', 'in_person')),
  location_or_link text,
  status           text not null default 'scheduled'
                   check (status in ('scheduled', 'cancelled', 'completed')),
  notes            text,
  created_at       timestamptz not null default now()
);
-- Only one scheduled interview per application at a time; cancelled and
-- completed records are retained.
create unique index interviews_one_scheduled_per_application_idx
  on public.interviews (application_id) where status = 'scheduled';

create table public.notifications (
  id               bigint generated always as identity primary key,
  user_id          uuid not null references public.profiles (id) on delete cascade,
  message          text not null,
  link             text,
  is_read          boolean not null default false,
  email_status     text not null default 'skipped'
                   check (email_status in ('pending', 'sent', 'failed', 'skipped')),
  email_attempts   integer not null default 0 check (email_attempts between 0 and 3),
  email_claimed_at timestamptz,
  created_at       timestamptz not null default now()
);
comment on column public.notifications.email_claimed_at is
  'Lease timestamp set by claim_pending_notifications() so concurrent email workers cannot claim the same row.';

create table public.announcements (
  id         bigint generated always as identity primary key,
  title      text not null,
  body       text not null,
  audience   text not null check (audience in ('all', 'students', 'recruiters')),
  created_by uuid not null references public.profiles (id),
  created_at timestamptz not null default now()
);

create table public.resources (
  id          bigint generated always as identity primary key,
  title       text not null,
  category    text not null,
  url         text not null,
  description text,
  skill_id    bigint references public.skills (id),
  created_by  uuid not null references public.profiles (id)
);

-- ---------------------------------------------------------------- indexes --
-- Foreign keys and columns used by RLS policies / filters.
create index student_profiles_branch_id_idx on public.student_profiles (branch_id);
create index companies_created_by_idx on public.companies (created_by);
create index recruiter_profiles_company_id_idx on public.recruiter_profiles (company_id);
create index student_skills_skill_id_idx on public.student_skills (skill_id);
create index resumes_student_id_idx on public.resumes (student_id);
create index certifications_student_id_idx on public.certifications (student_id);
create index placement_drives_created_by_idx on public.placement_drives (created_by);
create index jobs_company_id_idx on public.jobs (company_id);
create index jobs_posted_by_idx on public.jobs (posted_by);
create index jobs_drive_id_idx on public.jobs (drive_id);
create index jobs_status_idx on public.jobs (status);
create index job_branches_branch_id_idx on public.job_branches (branch_id);
create index job_skills_skill_id_idx on public.job_skills (skill_id);
create index applications_job_id_idx on public.applications (job_id);
create index applications_student_id_idx on public.applications (student_id);
create index applications_status_idx on public.applications (status);
create index interviews_application_id_idx on public.interviews (application_id);
create index notifications_user_id_idx on public.notifications (user_id);
create index notifications_email_status_idx on public.notifications (email_status);
create index announcements_created_by_idx on public.announcements (created_by);
create index resources_skill_id_idx on public.resources (skill_id);
create index resources_created_by_idx on public.resources (created_by);
