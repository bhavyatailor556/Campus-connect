# CampusConnect – System Architecture

> **Update 2026-11-29:** added branch divisions. Placement drives remain visible to everyone. Email dispatch has been removed, which supersedes any email-sending references below.

> **Canonical specification (revised November 28, 2026).** This is the approved 19-table, five-application-status design and the single source of truth for implementation. The earlier round-by-round 20-table proposal is archived at `archive/CampusConnect – System Architecture (2).md` and is **not** an active specification.

Nov 27, 2026 · @Bhavya

CampusConnect is a Next.js and TypeScript application on Supabase, with live and email notifications, job matching and skill gap analysis. It is a student-developed project for TCET, Mumbai, and is not an officially approved TCET system.

This replaces the brief's HTML, Flask and MySQL stack. The college has accepted this stack.

## Design decisions

| Area | Choice | Why |
| --- | --- | --- |
| Framework | Next.js 16, App Router, React and TypeScript | Pages and server logic in one project, with type checks that catch AI mistakes |
| UI | Tailwind CSS and shadcn/ui | Polished, consistent components |
| Database | Supabase Postgres with SQL migrations | Relational data with rules enforced in the database |
| Login | Supabase Auth with `@supabase/ssr` | Handles password hashing and cookie sessions |
| Permissions | Row Level Security (RLS) and database functions | Rules hold even if someone calls the data API directly |
| Files | Private Supabase Storage buckets | Resumes are never publicly reachable |
| Live updates | Supabase Realtime, private Broadcast channels | Notifications appear without refreshing |
| Email | Resend, sent from the server | Simple API for status and interview emails |
| Validation and charts | Zod and Recharts | Checks input and draws analytics |
| Hosting | Vercel and Supabase | Little server setup |

## System architecture

&#91;embedded content: system architecture · browser, Next.js, Supabase, email\]

A typical change: the browser submits a form, a Server Action validates it, a database function applies the rules, Realtime updates the recipient and the server sends any email.

## Folder structure

SQL lives in `supabase/`, application code in `src/`, and each role has its own route folder.

```text
campusconnect/
├── package.json
├── next.config.ts
├── tsconfig.json
├── .env.example            # variable names only
├── .env.local              # real keys, never committed
├── supabase/
│   ├── migrations/
│   │   ├── 0001_tables.sql
│   │   ├── 0002_security.sql      # grants and RLS policies
│   │   ├── 0003_functions.sql     # apply, review, matching
│   │   ├── 0004_notifications.sql # triggers and Realtime
│   │   ├── 0005_storage.sql       # buckets and file policies
│   │   ├── 0006_branches_authenticated_read.sql
│   │   ├── 0007_rls_recursion_fix.sql
│   │   └── 0008_branch_divisions.sql
│   └── seed.sql
├── src/
│   ├── proxy.ts            # session refresh
│   ├── app/
│   │   ├── layout.tsx
│   │   ├── globals.css     # theme colours
│   │   ├── (public)/       # landing, about
│   │   ├── (auth)/         # login, register
│   │   ├── auth/confirm/route.ts
│   │   ├── student/
│   │   ├── recruiter/
│   │   ├── admin/
│   │   └── api/reports/route.ts
│   ├── actions/            # auth, profile, jobs, applications,
│   │                       # interviews, admin
│   ├── components/
│   │   ├── ui/             # shadcn components
│   │   ├── layout/
│   │   ├── jobs/
│   │   ├── notifications/  # live bell and list
│   │   └── charts/
│   ├── lib/
│   │   ├── supabase/       # client, server, proxy, admin
│   │   ├── auth.ts         # requireRole()
│   │   ├── queries/
│   │   ├── validation/     # Zod schemas
│   │   └── email/          # templates and sender
│   └── types/database.ts   # generated from the database
├── tests/
│   ├── unit/
│   └── e2e/
└── docs/
```

## Roles, pages and actions

Pages read data in Server Components, while changes go through Server Actions that check the user and validate input.

| Page | Route | Main actions | Access |
| --- | --- | --- | --- |
| Landing, About | `/`, `/about` | None | Public |
| Login, Registration | `/login`, `/register` | Sign up, sign in, sign out | Public |
| Student Dashboard | `/student/dashboard` | Recommended jobs, announcements, drives | Student |
| Student Profile | `/student/profile` | Edit details and skills, upload certificates, email preference | Student |
| Job Listings | `/student/jobs` | Search, filter, sort by match | Student |
| Job Details | `/student/jobs/[id]` | Eligibility, match score, skill gap, apply | Student |
| Application Tracking | `/student/applications` | Follow status, view interview schedule | Student |
| Interviews | `/student/interviews` | View schedule | Student |
| Skill Gaps | `/student/skill-gaps` | Missing skills and resources | Student |
| Placement Preparation | `/student/preparation` | Browse resources | Student |
| Recruiter Dashboard | `/recruiter/dashboard` | Summary of own jobs | Recruiter |
| Company profile | `/recruiter/company` | Create and edit company | Recruiter |
| Jobs | `/recruiter/jobs`, `/new`, `/[id]/edit` | Post, edit, close | Job owner |
| Applicants | `/recruiter/jobs/[id]/applicants` | Review applicants, change application status | Job owner |
| Interview Scheduling | `/recruiter/applications/[id]/interview` | Schedule or cancel | Job owner |
| Admin Dashboard | `/admin/dashboard` | Placement summary | Admin |
| Users | `/admin/users` | Enable or disable accounts | Admin |
| Job review | `/admin/jobs` | Approve or reject | Admin |
| Drives, announcements, resources | `/admin/drives`, `/announcements`, `/resources` | Create and manage | Admin |
| Applications | `/admin/applications` | Monitor | Admin |
| Analytics | `/admin/analytics` | Charts | Admin |
| Report download | `/api/reports` | CSV export | Admin |
| Notifications | `/[role]/notifications` | Mark as read | Logged in |

Recruiters see profiles only for their own applicants, and see resumes and certificates only after the student submits a resume for that job. This protects student privacy.

## Database schema

The database has 19 tables in the `public` schema, linked to the login records that Supabase Auth keeps in `auth.users`.

&#91;embedded content: core database relationships · 19 tables\]

| Table | Main columns | Keys and rules |
| --- | --- | --- |
| `profiles` | id, full\_name, email, role, is\_active, email\_opt\_in, created\_at | PK id, FK auth.users; role is student, recruiter or admin |
| `branches` | id, code, name | PK id; code unique |
| `divisions` | id, branch\_id, name | PK id; name A to D; unique per branch; clients read only |
| `student_profiles` | user\_id, roll\_no, branch\_id, division\_id, cgpa, graduation\_year, tenth\_pct, twelfth\_pct, phone | PK user\_id; FK profiles, branches; cgpa 0 to 10; division must belong to the branch and cannot be set without one |
| `companies` | id, name, website, description, created\_by | PK id; name unique |
| `recruiter_profiles` | user\_id, company\_id, designation, phone | PK user\_id; FK profiles, companies |
| `skills` | id, name | PK id; name unique, compared case-insensitively |
| `student_skills` | student\_id, skill\_id | Composite PK |
| `resumes` | id, student\_id, original\_name, storage\_path, is\_active, uploaded\_at | PK id; one active resume per student |
| `certifications` | id, student\_id, title, issuer, issued\_on, storage\_path | PK id |
| `placement_drives` | id, title, drive\_date, venue, description, created\_by | PK id |
| `jobs` | id, company\_id, posted\_by, drive\_id, title, job\_type, description, location, salary\_text, min\_cgpa, deadline, status, review\_note, created\_at | PK id; drive optional; job\_type is full\_time or internship |
| `job_branches` | job\_id, branch\_id | Composite PK |
| `job_skills` | job\_id, skill\_id, is\_required | Composite PK |
| `applications` | id, job\_id, student\_id, resume\_id, status, applied\_at, updated\_at | Unique (job\_id, student\_id); the resume belongs to the student and is active |
| `interviews` | id, application\_id, scheduled\_at, mode, location\_or\_link, status, notes | FK applications; one scheduled interview per application |
| `notifications` | id, user\_id, message, link, is\_read, email\_status, email\_attempts, email\_claimed\_at, created\_at | FK profiles |
| `announcements` | id, title, body, audience, created\_by, created\_at | FK profiles |
| `resources` | id, title, category, url, description, skill\_id, created\_by | skill\_id optional |

Use identity columns for numeric IDs, `uuid` for user IDs and `timestamptz` for times. Index foreign keys used in filters and RLS policies. Disable accounts and close jobs rather than deleting them.

Skills are custom: students and recruiters type the skills they want, and no pre-made catalogue is seeded. Matching compares normalised names (case and spacing ignored), so synonyms do not match.

## Core workflows

A job reaches students only after approval, and each application moves through the hiring stages in order.

### Registration and accounts

- Public users can register only as `student` or `recruiter`.
- Public registration must never create an admin account or permit self-promotion.
- The first admin is assigned manually by the owner in the Supabase SQL Editor after creating the account.
- Profile/role setup is completed after the Auth user is created. Students must choose a branch and a division (A to D) at registration; recruiters choose neither. Students created before divisions existed may have none.

### Job approval

1. A recruiter posts a job, saved as `pending`.
2. An admin marks it `approved` or `rejected`, with a note.
3. Editing an approved job returns it to `pending`.
4. The recruiter can mark it `closed`; applications also stop after the deadline.

### Eligibility and applying

A student is eligible only when all of the following hold:

- Student account is active.
- Job is approved, not closed, and before its deadline.
- Student CGPA meets the job's minimum CGPA.
- Student branch is allowed; an empty allowed-branch list means no branch restriction. Division never affects eligibility.
- Student has every required skill; an empty job-skill list means no skill restriction.
- The selected resume belongs to the student and is active.

Direct inserts into `applications` are blocked, so this function is the only way to apply. Recheck eligibility inside the function at application time. The unique `(job_id, student_id)` key prevents duplicate applications.

```sql
create function public.apply_to_job(p_job_id bigint, p_resume_id bigint)
returns bigint
language plpgsql security definer set search_path = ''
as $$
declare
  v_student uuid := (select auth.uid());
  v_id bigint;
begin
  if not exists (select 1 from public.resumes
                 where id = p_resume_id and student_id = v_student and is_active) then
    raise exception 'CC007: Resume does not belong to the student or is not active';
  end if;
  if not public.is_eligible(v_student, p_job_id) then
    raise exception 'CC001: Not eligible for this job';
  end if;

  insert into public.applications (job_id, student_id, resume_id)
  values (p_job_id, v_student, p_resume_id)
  returning id into v_id;

  return v_id;
end $$;
```

Revoke default execute rights on these functions, then grant only the ones users should call.

### Application status

The stored application statuses are `applied`, `shortlisted`, `interview_scheduled`, `selected` and `rejected`. Only the owner of the job can change application status, through a checked database function.

Approved status transitions:

| From | Allowed to |
| --- | --- |
| `applied` | `shortlisted`, `selected`, `rejected` |
| `shortlisted` | `selected`, `rejected` |
| `interview_scheduled` | `selected` (only if the associated interview is completed), `rejected` |

`selected` and `rejected` are terminal. There are no reverse transitions. Rejection can occur from any non-terminal stage. `interview_scheduled` is reached only by scheduling an interview, never by a direct status change.

Interview rules:

- Scheduling an interview requires a `shortlisted` application and a future timestamp. Saving the interview and setting the application to `interview_scheduled` is atomic.
- Cancelling an interview sets it to `cancelled` and returns the application to `shortlisted`, atomically. The cancelled interview record is retained. Rescheduling after a cancellation is allowed, and only one `scheduled` interview may exist per application at a time.
- `complete_interview` is an owner-only function that moves an interview from `scheduled` to `completed`, only at or after its scheduled time. Completing an interview does not change the application status; the application stays `interview_scheduled` until it is selected or rejected.

### Job matching and skill gaps

Matching is a transparent formula calculated in the database, with no paid AI service. Required skills count twice as much as preferred ones.

```latex
\text{Match score} = 100 \times \frac{2R_{m} + P_{m}}{2R + P}
```

R and P are the job's required and preferred skill counts; the subscript m means the student has them. A student with 2 of 3 required and 1 of 2 preferred skills scores 63. A job with no listed skills shows no score.

| Feature | Rule |
| --- | --- |
| Recommended jobs | Open, approved, eligible jobs, sorted by score then deadline |
| Close matches | CGPA and branch fit, but a required skill is missing |
| Job skill gap | Required and preferred skills the student lacks |
| Overall skill gap | Most frequent missing skills across open jobs for the student's branch |
| Learning links | `resources` rows tagged with each missing skill |

The score measures listed-skill overlap only. It is not a prediction of selection, and skills are self-declared.

## Live and email notifications

One notification row drives both the live alert and the email.

1. A database function or trigger inserts the row.
2. A trigger broadcasts it to the private topic `user:<id>:notifications`.
3. An RLS policy on `realtime.messages` lets only that user subscribe.
4. The bell updates, and reloads from the table after a reconnect.
5. After the Server Action succeeds, the server claims pending emails, sends them through Resend and records the result.
6. Failed emails retry on a later send run, up to 3 attempts.

| Event | Who is notified | Email |
| --- | --- | --- |
| Job submitted or edited | Admins | No |
| Job approved or rejected | Recruiter | Yes |
| New application | Recruiter | No |
| Application status or interview update | Student | Yes, if opted in |
| New announcement | Chosen audience | No |

Email dispatch design: the `notifications` table carries `email_claimed_at` so a server-side dispatcher can claim rows atomically (a claim lease recovers expired claims, so concurrent workers cannot claim the same row). A stable idempotency key derived from the notification ID is sent to Resend with the same payload on every retry; Resend's dedupe makes double sends unlikely but exactly-once delivery is not guaranteed. A cron schedule (every 5 minutes, configured by the owner after deployment) calls a secret-protected Route Handler that runs the dispatcher; the attempt counter never passes 3, and no attempt is consumed while email is not configured.

Resend's free plan is reported to allow [3,000 emails a month and 100 a day](https://flexprice.io/blog/detailed-resend-pricing-guide), so bulk announcements stay in the app. Sending to other people needs a verified domain. Use custom SMTP for sign-up and password emails too, because Supabase's [default sender is only for testing](https://github.com/supabase/supabase/discussions/15896).

## Analytics definitions

| Measure | Definition |
| --- | --- |
| Students, recruiters | Active users in each role |
| Applications | Rows in `applications`, grouped by status |
| Placed students | Distinct students selected for at least one full-time job |
| Placement rate | Placed students ÷ active students × 100 |
| Branch-wise results | Students, applications and placed students per branch |
| Division-wise results | Students, applications, placed students and placement rate per branch-division |

## Security

The browser can call Supabase directly, so the database itself must enforce every permission.

| Risk | Control |
| --- | --- |
| Open tables | Enable RLS on every `public` table; add only the policies needed |
| Self-promotion to admin | Sign-up trigger accepts only student or recruiter; users cannot update role or is\_active |
| First admin | Set the role once in the Supabase SQL Editor |
| Trusting a forged session | Verify with `getClaims()` on the server, not `getSession()` |
| Bypassing eligibility or status rules | No direct writes to applications or interviews; use checked functions |
| Changing an ID in the URL | RLS ownership checks on rows |
| Leaked secret key | Server-only `SUPABASE_SECRET_KEY`, used for email sending; never prefix it `NEXT_PUBLIC_` |
| Unsafe input | Zod in Server Actions, constraints in Postgres, React's default escaping |
| Harmful uploads | Private buckets, type limits, 2 MB cap, random file names |
| File access | Storage policies for owner, related recruiter and admin; short-lived signed links |
| Password guessing | Supabase Auth rate limits; add CAPTCHA if abused |
| Disabled accounts | RLS and functions check is\_active on every request |

The proxy only refreshes sessions and redirects. Each page and Server Action must still check the user and role. Use the new [publishable and secret keys](https://supabase.com/docs/guides/getting-started/api-keys), as the legacy keys are being retired at the end of 2026.

## Frontend design system

Theme colours live in `globals.css`, so one edit restyles the whole site. These values are proposed, not official TCET branding.

```css
@import "tailwindcss";

@theme {
  --color-brand-blue: #0B3D91;
  --color-brand-orange: #F47B20;
  --color-brand-gold: #D4A017;
}
```

- Build buttons, cards, forms, tables and dialogs from shadcn/ui.
- Collapse the sidebar on phones and let wide tables scroll.
- Show loading, empty and error states on every data page.
- Keep animations subtle and respect reduced-motion settings.
- Use dark text on orange and gold for readable contrast.
- Use a text wordmark and your own images, with no unverified official logos.

## Setup, testing and deployment

You need Node.js 26 LTS, Git, VS Code, Chrome, a Supabase project and a Resend account. These commands apply once the project files exist.

```bat
npm install
copy .env.example .env.local
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF
npx supabase db push
npx supabase gen types typescript --linked > src/types/database.ts
npm run dev
```

Fill in `.env.local` before `npm run dev`, run `seed.sql` once in the SQL Editor and open `http://localhost:3000`.

| Variable | Visible to browser |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Yes |
| `SUPABASE_SECRET_KEY` | No |
| `RESEND_API_KEY` | No |
| `EMAIL_FROM` | No |
| `CRON_SECRET` | No |

| Test type | What to check |
| --- | --- |
| Unit (Vitest) | Validators and email templates |
| Database | Eligibility, status transitions, match scores, RLS using a separate account for each role |
| End to end (Playwright) | Register, post, approve, apply, interview, select, notify |
| Security | Another user's data, direct API writes, duplicate application, bad upload |
| Build and manual | `npm run build`, then phone and desktop screens |

For deployment, add the variables in Vercel and add the live address to Supabase's allowed redirect URLs. The free Supabase plan includes [500 MB of database and 1 GB of file storage](https://supabase.com/pricing.md), and pauses projects after a week of inactivity. Restore it well before a demo, and keep your own database backups.

## Planned extensions (not implemented)

| Feature | Where it will plug in |
| --- | --- |
| AI resume parsing | Server job reading files from Storage |
| AI-assisted recommendations | Adds to the formula-based matching |
| Alumni referrals | New role and referral table |
| AI mock interviews | New route folder and tables |
| Advanced analytics | Status history table and more database views |

## Development roadmap

Build one phase per AI session, test it and commit to Git before starting the next.

| Phase | Build | Done when |
| --- | --- | --- |
| 1 | Next.js project, theme, landing and About pages | `npm run build` passes; pages resize correctly |
| 2 | Supabase tables, grants and RLS | Each role sees only permitted rows |
| 3 | Registration, login, proxy, role guards | Wrong roles are blocked |
| 4 | Student profile, skills, uploads | Files stay private |
| 5 | Company profile, job posting | A job saves as pending |
| 6 | Admin job approval and user management | Only approved jobs reach students |
| 7 | Eligibility, applications, resume and status changes | Stages cannot be skipped; ineligible and duplicate applications fail |
| 8 | Job matching and skill gaps | Scores match hand calculations |
| 9 | Interviews, announcements, live and email notifications | Each event reaches the right user |
| 10 | Drives, resources, analytics, reports, testing, deployment | All tests pass on the live site |

### Rules to give your AI coding tool

- Follow this document and change one phase at a time.
- Put every database change in a new migration file.
- Never disable RLS to make an error disappear.
- Never place secret keys in code or prompts.
- Explain each changed file in simple language, ready for your viva and PDF.

## Sources

Checked on 27 November 2026.

- [Next.js support policy](https://nextjs.org/support-policy)
- [Supabase server-side client guide](https://supabase.com/docs/guides/auth/server-side/creating-a-client)
- [Supabase Realtime guidance](https://supabase.com/docs/guides/getting-started/ai-prompts/use-realtime)
- [Supabase pricing](https://supabase.com/pricing.md)
- [Resend pricing guide by Flexprice](https://flexprice.io/blog/detailed-resend-pricing-guide)
