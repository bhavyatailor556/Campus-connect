# CampusConnect — Shared Project Context and Rules

## 1. Project identity and goal

**CampusConnect** is a student-developed placement portal for TCET, Mumbai. It is not an officially approved TCET system. Do not imply college endorsement, use unverified official logos, or present it as an official college service.

The application serves three roles:
- **Student:** maintain a profile and resume, discover eligible jobs, understand skill gaps, apply, and track applications/interviews.
- **Recruiter:** maintain a company profile, post jobs, review applicants for the recruiter's own jobs, schedule interviews, and update application outcomes.
- **Admin:** manage accounts, review jobs, manage placement drives/announcements/resources, monitor applications, view analytics, and export reports.

The goal of the first build is a working prototype/demo, not a college-wide production deployment. Initial test data should be fictitious. Only about **3–4 sample resumes** are planned for initial testing. The existing 2 MB upload cap should remain unless the owner changes it.

## 2. Source-of-truth and precedence

Read the companion canonical document `CampusConnect – System Architecture.md` before implementation. Keep it in the repository at `docs/CampusConnect-System-Architecture.md`.

Resolve decisions in this order:
1. The user's latest explicit decisions in the conversation.
2. The canonical architecture document.
3. This agent brief, which operationalizes the architecture and divides file ownership.

If a detail is absent, ambiguous, or contradictory, do **not** silently invent a business rule. Record it in the handoff/report and ask the project owner when it blocks implementation.

The architecture export contains placeholders for embedded diagrams (system architecture, database relationships, and application-status flow); the actual diagram contents are not present in the Markdown text. Use the written rules below and do not claim to have inspected those missing diagrams.

## 3. Agreed technology and hosting decisions

- Framework: **Next.js 16**, App Router, React and TypeScript.
- UI: **Tailwind CSS** and **shadcn/ui**.
- Database: **Supabase PostgreSQL**, managed through SQL migrations.
- Authentication: **Supabase Auth** with `@supabase/ssr`.
- Authorization: PostgreSQL **Row Level Security (RLS)** and checked database functions, plus server-side role checks.
- Files: private **Supabase Storage** buckets.
- Live alerts: **Supabase Realtime**, private per-user Broadcast topics.
- Email: **Resend**, invoked from the server.
- Validation: **Zod**.
- Charts: **Recharts**.
- Source control: **GitHub**.
- Web hosting: **Vercel**.

### Initial environment — important user decision

For the initial build, use **Supabase Cloud in Mumbai** and **do not use Docker**. The laptop runs only the local Next.js development server, editor, and browser. The database, Auth, Storage, and Realtime run in Supabase Cloud. Supabase CLI commands that manage a linked hosted project are allowed when configured, but do not run `supabase start`, `supabase db reset`, or any Docker-based local stack in this initial phase.

The intended Vercel Function region is Mumbai (`bom1`) so server functions are near the Mumbai Supabase project. Configure this at deployment; do not make production deployment a prerequisite for local coding.

Docker/Supabase local development is a **future optional upgrade** when the owner has suitable hardware. Do not introduce Docker files or make Docker a current prerequisite. The application should remain portable so that the same migration files can later be used with local Supabase or a self-hosted setup.

Use one dedicated development/demo Supabase project initially. A separate production project can be created before real college-wide use. Do not assume that the current prototype data is production data.

### Secrets and environment variables

The application uses these variable names:

```env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
SUPABASE_SECRET_KEY=
RESEND_API_KEY=
EMAIL_FROM=
```

Only the URL and publishable key may be browser-visible. `SUPABASE_SECRET_KEY` and `RESEND_API_KEY` must be server-only. Never place actual credentials in source files, Markdown prompts, screenshots, Git, or logs. Create `.env.example` with names only. The owner enters real values into `.env.local` and the hosting provider's secret settings.

Do not create accounts, subscribe to paid plans, add billing, deploy, alter a hosted database, or send real emails on the user's behalf. Prepare the code and clearly list any manual account/configuration steps.

## 4. Application routes and role scope

All roles use the same login/registration system. After authentication, send users to the dashboard for their actual database role. Directly visiting another role's route must be denied or redirected, and RLS must independently protect the data.

### Public and authentication routes
- `/` — landing page.
- `/about` — project/about page.
- `/login`, `/register` — sign-in and registration.
- `/auth/confirm` — Supabase email confirmation/callback route.

### Student routes (`/student/...`)
- `/student/dashboard` — recommended jobs, announcements, drives.
- `/student/profile` — profile, skills, resume/certifications, email preference.
- `/student/jobs` — search, filter, sort by match.
- `/student/jobs/[id]` — job details, eligibility, match score, skill gap, apply.
- `/student/applications` — application tracking.
- `/student/interviews` — interview schedule.
- `/student/skill-gaps` — missing skills and learning resources.
- `/student/preparation` — placement preparation resources.
- `/student/notifications` — notifications and mark-as-read.

### Recruiter routes (`/recruiter/...`)
- `/recruiter/dashboard` — summary of the recruiter's own jobs.
- `/recruiter/company` — company profile.
- `/recruiter/jobs` — own jobs; include create/edit routes (`/new`, `/[id]/edit`).
- `/recruiter/jobs/[id]/applicants` — applicants for the recruiter's own job.
- `/recruiter/applications/[id]/interview` — schedule/cancel an interview.
- `/recruiter/notifications` — notifications.

### Admin routes (`/admin/...`)
- `/admin/dashboard` — placement summary.
- `/admin/users` — enable/disable accounts.
- `/admin/jobs` — approve/reject jobs.
- `/admin/drives` — placement drives.
- `/admin/announcements` — announcements.
- `/admin/resources` — learning resources.
- `/admin/applications` — monitor applications.
- `/admin/analytics` — charts and analytics.
- `/admin/notifications` — notifications.
- `/api/reports` — admin-only CSV report export.

Recruiters may view student profiles/resumes only for students who applied to their own jobs. They must not browse all student records.

## 5. Database schema — 18 public tables

Supabase Auth separately maintains `auth.users`. The following 18 application tables belong in the `public` schema:

1. `profiles`: `id`, `full_name`, `email`, `role`, `is_active`, `email_opt_in`, `created_at`; primary key linked to `auth.users`.
2. `branches`: `id`, `code`, `name`; unique branch code.
3. `student_profiles`: `user_id`, `roll_no`, `branch_id`, `cgpa`, `graduation_year`, `tenth_pct`, `twelfth_pct`, `phone`; one-to-one with profile; CGPA 0–10.
4. `companies`: `id`, `name`, `website`, `description`, `created_by`; company name unique.
5. `recruiter_profiles`: `user_id`, `company_id`, `designation`, `phone`; one-to-one with profile.
6. `skills`: `id`, `name`; skill name unique.
7. `student_skills`: `student_id`, `skill_id`; composite primary key.
8. `resumes`: `id`, `student_id`, `original_name`, `storage_path`, `is_active`, `uploaded_at`.
9. `certifications`: `id`, `student_id`, `title`, `issuer`, `issued_on`, `storage_path`.
10. `placement_drives`: `id`, `title`, `drive_date`, `venue`, `description`, `created_by`.
11. `jobs`: `id`, `company_id`, `posted_by`, `drive_id`, `title`, `job_type`, `description`, `location`, `salary_text`, `min_cgpa`, `deadline`, `status`, `review_note`, `created_at`.
12. `job_branches`: `job_id`, `branch_id`; composite primary key.
13. `job_skills`: `job_id`, `skill_id`, `is_required`; composite primary key.
14. `applications`: `id`, `job_id`, `student_id`, `resume_id`, `status`, `applied_at`, `updated_at`; unique `(job_id, student_id)`.
15. `interviews`: `id`, `application_id`, `scheduled_at`, `mode`, `location_or_link`, `status`, `notes`.
16. `notifications`: `id`, `user_id`, `message`, `link`, `is_read`, `email_status`, `email_attempts`, `created_at`.
17. `announcements`: `id`, `title`, `body`, `audience`, `created_by`, `created_at`.
18. `resources`: `id`, `title`, `category`, `url`, `description`, `skill_id`, `created_by`; `skill_id` optional.

Use UUIDs for user IDs, identity columns for numeric IDs, and `timestamptz` for timestamps. Add useful foreign-key/filter/RLS indexes. Close jobs and deactivate accounts rather than deleting them. Do not add unapproved tables or planned extensions (for example an application status-history table) during this first build.

Branch names and the official skill catalogue have not been supplied. Do not invent official TCET branch lists or claim a seed list is authoritative. Provide a clearly marked editable seed template or ask the owner for the approved values.

## 6. Core business workflows

### Registration and accounts
- Public users can register only as `student` or `recruiter`.
- Public registration must never create an admin account or permit self-promotion.
- The first admin is assigned manually by the owner in the Supabase SQL Editor after creating the account.
- Profile/role setup is completed after the Auth user is created.

### Recruiter job posting and approval
1. Recruiter posts a job; initial status is `pending`.
2. Admin approves or rejects it and can add a review note.
3. Editing an approved job returns it to `pending` for another review.
4. Recruiter can close their own job.
5. Applications stop when the deadline has passed or the job is closed.
6. Only approved, open jobs are discoverable to students.

### Eligibility and applying
A student is eligible only when all of the following hold:
- Student account is active.
- Job is approved, not closed, and before its deadline.
- Student CGPA meets the job's minimum CGPA.
- Student branch is allowed; an empty allowed-branch list means no branch restriction.
- Student has every required skill; an empty job-skill list means no skill restriction.
- The selected resume belongs to the student and is active.

Direct application inserts must be blocked. A checked database function is the only application path. The unique `(job_id, student_id)` key prevents duplicate applications. Recheck eligibility inside the database function at application time.

### Application statuses and interviews
The stored application statuses are:
- `applied`
- `shortlisted`
- `interview_scheduled`
- `selected`
- `rejected`

Only the owner of the job can change application status, through a checked database function. Rejection can occur from any open/non-terminal stage. `selected` and `rejected` are terminal outcomes unless the owner explicitly approves a future rule change. Do not invent other status transitions where the architecture's embedded status diagram is unavailable; record any unresolved edge case.

Scheduling an interview requires a shortlisted application and a future timestamp. Saving the interview and the corresponding `interview_scheduled` application status must be atomic. Recruiters may cancel their own interviews.

### Job matching and skill gaps
Matching is a transparent database calculation, not an external paid AI service:

`Match score = 100 × (2 × matched_required + matched_preferred) / (2 × total_required + total_preferred)`

Required skills have twice the weight of preferred skills. If a job has no listed skills, show no score rather than dividing by zero. Example: 2 of 3 required and 1 of 2 preferred produces 62.5, displayed as 63 if rounded to the nearest integer.

- Recommended jobs: open, approved and eligible jobs, sorted by score then deadline.
- Close matches: branch and CGPA fit but at least one required skill is missing.
- Job gap: required/preferred skills the student lacks.
- Overall gap: frequently missing skills across open jobs for the student's branch.
- Learning links: resources tagged to missing skills.

The score measures overlap with self-declared listed skills. It is not a prediction of hiring or selection. Do not add AI resume parsing or AI ranking in this build.

### Notifications and email
One `notifications` row should drive the in-app notification and, where applicable, an email.

- Job submitted/edited → admins; no email.
- Job approved/rejected → recruiter; email.
- New application → recruiter; no email.
- Application status/interview update → student; email only if opted in.
- New announcement → selected audience; no email.

Use private Realtime topic `user:<id>:notifications`; only that user may subscribe. On reconnect, reload notifications from the database. Email sending is server-side through Resend. Failed email delivery may be retried up to three attempts. Do not send real emails in tests. If Resend is not configured/verified, keep email delivery disabled or safely report that it is not configured; do not fake a successful send.

## 7. Security requirements — mandatory

- Enable RLS on every public application table and define the minimum necessary policies.
- RLS must enforce access even if someone calls Supabase APIs directly.
- No public admin registration and no user-controlled updates to `role` or `is_active`.
- Verify the authenticated user on the server using the Supabase SSR guidance and `getClaims()`; do not rely on `getSession()` alone for authorization.
- Every protected page and every Server Action checks authentication and role. Proxy/middleware session refresh and redirects are not sufficient security by themselves.
- No direct client inserts/updates for applications or interviews. Use checked database functions with restricted execute grants.
- Use `SECURITY DEFINER` functions carefully, with a fixed safe `search_path`, explicit authorization checks, and least-privilege grants.
- Never expose `SUPABASE_SECRET_KEY` or a service/admin client to browser code. Restrict admin client usage to explicitly necessary server-only operations.
- Validate Server Action input with Zod; also enforce constraints/business invariants in PostgreSQL.
- Private Storage buckets only. Keep the 2 MB upload cap, enforce allowed file types, use random storage names, and issue short-lived signed URLs.
- Storage access: owner, related recruiter for applicants to that recruiter's own job, and admin only.
- Check `is_active` in policies/functions on each relevant request.
- Use Auth rate limits; CAPTCHA is a later mitigation if abuse warrants it.
- Never disable RLS to make an error disappear.

## 8. UI and accessibility requirements

Proposed theme colours (not official TCET branding):
- Brand blue `#0B3D91`
- Orange `#F47B20`
- Gold `#D4A017`

Use text wordmark and original/simple project visuals; do not use unverified official logos. Use shadcn/ui for buttons, cards, forms, tables and dialogs. Provide responsive desktop/mobile layouts, loading/empty/error states on every data page, scrollable wide tables on small screens, subtle animation, and reduced-motion support. Ensure dark text on orange/gold for contrast. Keep visual design consistent across all three roles.

## 9. Deployment and configuration assumptions

- Local development: Next.js `npm run dev` on the laptop, connecting to the hosted Supabase development project.
- Hosted backend: Supabase Cloud project in Mumbai (`ap-south-1`, if available in the project creation flow).
- Website hosting: Vercel; intended Function region `bom1`.
- Add live/preview callback URLs to Supabase Auth redirect allow-list when deployment exists.
- Supabase CLI migrations are the source of schema changes. Every database change must be a new migration file; do not make undocumented dashboard-only schema edits.
- `supabase db push` applies migrations to the linked hosted project. Do not run it against any remote project until the owner has supplied/confirmed the project reference and explicitly approved applying migrations. Never run `db reset` against a hosted project.
- Generate `src/types/database.ts` from the linked schema with Supabase CLI after migrations are applied. If the hosted project is not yet linked, clearly mark any temporary types as provisional and record the exact generation command for the owner.
- Vercel deployment is later; do not require a live deployment before local feature development.
- Check current Vercel plan terms before any official/non-personal college deployment.

## 10. Testing expectations

Use fictitious test accounts for each role (student, recruiter, admin) and separate sessions. Test at minimum:
- Registration cannot create an admin.
- A student cannot access another student's private data.
- A recruiter cannot view applicants/resumes for another recruiter's jobs.
- An unauthenticated or wrong-role user cannot access protected routes/actions.
- A disabled account cannot use protected operations.
- Unapproved/closed/expired jobs cannot be applied to.
- Ineligible and duplicate applications fail at database level.
- Job owner only can change application status/schedule interviews.
- Invalid file type/oversized file is rejected; files remain private.
- Notification topic isolation and database reload after reconnect.
- Email is sent only when configured and opted-in where required.
- Analytics definitions and CSV export are correct.
- `npm run lint`, type-check, tests, and production build pass (use the actual script names documented by Agent 1).

Only 3–4 dummy resumes are needed for the first test pass. Never use real student records or personal resumes without the owner's explicit direction and appropriate permission.

## 11. Out of scope for this initial build

Do not implement these planned extensions now:
- AI resume parsing.
- AI-assisted recommendations beyond the specified deterministic skill-overlap formula.
- Alumni referrals.
- AI mock interviews.
- Advanced analytics requiring an application status-history table.

Do not add extra technology stacks, paid AI APIs, Docker, Redis, extra storage providers, or extra database services unless the owner approves the change.

## 12. Working style for both agents

- Work sequentially in the same repository. Do not run both agents at the same time.
- Inspect the existing repository and Git status before changing anything. Preserve existing user work.
- Implement only the files assigned to your agent in this brief. Do not edit the other agent's owned files.
- Do not rewrite or reformat unrelated files.
- Prefer simple, maintainable code appropriate for a student project. Avoid unnecessary abstractions and dependencies.
- Keep the code typed. Avoid `any` unless a specific external typing limitation is explained.
- Do not create fake backend success, hardcoded production records, or non-functional buttons.
- Run available lint/typecheck/tests/build. Report exact commands and actual results; never claim a test passed if it was not run.
- Do not hide or silently work around failing security tests.
- For a blocker, make at most two focused attempts. If still unresolved, stop, preserve the failure output, explain the likely cause, and list the precise manual action needed from the owner. Do not launch a broad refactor.
- Never print secrets to terminal output or include them in reports.
- Do not push to GitHub or deploy without the owner's explicit instruction. A local commit/checkpoint is recommended after the agent finishes if the repository is already under Git.
- Explain important changed files and setup steps in plain language so the owner can understand and present the project.

# Agent 2 — DeepSeek Harness (RUN SECOND)

## Mission

You are **Agent 2**. You run only after Agent 1 (ZCode/GLM) has completed. Build the user-facing CampusConnect application and its feature workflows using the foundation created by Agent 1.

You are not replacing Agent 1's foundation. You must read `docs/AGENT_1_FOUNDATION_HANDOFF.md` first and follow its actual exported functions, database types, RPC names, and migration contract. Do not guess those names.

## Mandatory start gate

Before coding:
1. Confirm Agent 1's `docs/AGENT_1_FOUNDATION_HANDOFF.md` exists and read it fully.
2. Read `docs/CampusConnect-System-Architecture.md` and this brief.
3. Inspect repository structure and `git status`.
4. Confirm Agent 1 says the foundation is ready. If its handoff says a blocking item remains, do not work around it; report the blocker to the owner.
5. Run the available baseline lint/typecheck command if practical and record the starting state.

If the handoff file is missing or unclear, stop and ask the owner to resolve the handoff. Do not invent the Supabase client/auth/RPC contract.

## Strict file ownership — Agent 2 only

You may create or edit the following files/paths. Do not edit Agent 1-owned files.

### App routes and page layouts
- `src/app/(public)/**`
- `src/app/(auth)/**`
- `src/app/auth/confirm/route.ts`
- `src/app/student/**`
- `src/app/recruiter/**`
- `src/app/admin/**`
- `src/app/api/reports/route.ts`

Do **not** edit `src/app/layout.tsx`, `src/app/globals.css`, or `src/proxy.ts`.

### Application code and UI
- `src/actions/**`
- `src/components/**` (including `ui/`, `layout/`, `jobs/`, `notifications/`, and `charts/`)
- `src/lib/queries/**`
- `src/lib/validation/**`
- `src/lib/email/**`
- `src/lib/notifications/**` if needed
- `src/lib/matching/**` only for presentation/data-shaping helpers; the authoritative match calculation remains in the database.
- `src/lib/utils.ts` or other helper files only if placed under these Agent 2-owned application directories; avoid creating cross-cutting root utilities without asking.

### Tests and user documentation
- `tests/**`
- `public/**`
- `docs/USER_GUIDE.md`
- `docs/AGENT_2_IMPLEMENTATION_REPORT.md`
- `docs/AGENT_2_CHANGE_REQUESTS.md` if a foundation change is needed.

Do not edit:
- Root config files, `package.json`, or lockfiles.
- `.env.example` or `.env.local`.
- `supabase/**` migrations or seed files.
- `src/lib/supabase/**`, `src/lib/auth.ts`, `src/types/database.ts`, `src/types/app.ts`.
- Agent 1's handoff document.

If you need a new dependency or a change to any Agent 1-owned file, do not modify it. Record the exact request (why it is needed, package/file, proposed change) in `docs/AGENT_2_CHANGE_REQUESTS.md` and continue only with tasks that can safely proceed.

## Implementation tasks

### A. Public website and authentication UI
- Create a responsive landing page and About page.
- Use a text wordmark and proposed project colours; do not present CampusConnect as officially endorsed by TCET or use unverified official logos.
- Create login and registration pages for the same application.
- Registration may offer only student/recruiter roles; never show a public admin registration option.
- Implement sign-in, sign-up, sign-out, and confirmation/callback flow using Agent 1's Supabase server/client/auth contract.
- Route an authenticated user to the dashboard for their database role.
- Show clear validation, loading, success, empty and error states.

### B. Student experience
Implement all student routes from the shared route list:
- Dashboard with recommended jobs, announcements and drives.
- Profile management (personal/academic details, branch, CGPA, skills, phone and email preference).
- Resume/certification upload and management using private Storage; enforce the documented 2 MB limit and allowed types in the UI as well as server/database constraints.
- Job listing search/filter/sort.
- Job details with eligibility reasons, match score and missing required/preferred skills.
- Apply using the checked database RPC only. Never insert directly into `applications`.
- Application tracking with the actual database status.
- Interview schedule.
- Skill gap and preparation/resource pages.
- Student notifications and mark-as-read.

### C. Recruiter experience
Implement all recruiter routes:
- Dashboard showing only the recruiter's own jobs and their summaries.
- Company profile create/edit.
- Job create/edit/close. New jobs start as `pending`; editing an approved job must return it to pending according to the database contract.
- Applicant list only for the recruiter's own jobs.
- Resume preview/download through short-lived signed URLs only after verifying the recruiter owns the job and the student applied to it.
- Status changes through Agent 1's checked job-owner RPC only.
- Interview scheduling/cancellation through the checked database function; require a shortlisted application and future time.
- Recruiter notifications.

### D. Admin experience
Implement all admin routes:
- Dashboard and placement summary.
- User management: enable/disable accounts, never allow admins to delete the history or expose secrets.
- Job review: approve/reject with review note.
- Placement drives CRUD.
- Announcements with audience selection.
- Learning resources, optionally tagged to skills.
- Application monitoring.
- Analytics charts with the definitions below.
- CSV report endpoint guarded by admin role.
- Admin notifications.

### E. Server Actions, queries and validation
- Put mutations in `src/actions/**` and read/query helpers in `src/lib/queries/**`.
- Every Server Action must validate input with Zod, obtain a verified user, check role/ownership, and return safe structured results or user-facing errors.
- Never rely on the proxy alone for authorization.
- Use Agent 1's documented Supabase server client/auth helpers and exact database RPC contract.
- Do not bypass RLS or use the secret/admin client as a shortcut around missing policies.
- Do not perform direct writes to `applications` or `interviews`; use the checked RPCs.
- Avoid N+1 queries and avoid selecting unnecessary personal data.
- Never let a recruiter list all students or access other recruiters' applicants.
- Use server components for initial protected reads where appropriate; use client components only for actual interaction/realtime features.

### F. Job matching and skill-gap interface
- Read the authoritative database-produced score and gap data; do not calculate an independent score in frontend code.
- Show no score for jobs with no listed skills.
- Make clear that the score represents listed-skill overlap and is not a selection prediction.
- Recommended jobs must be open, approved and eligible, sorted by score then deadline as specified.
- Close matches may be shown separately when branch/CGPA fit but required skills are missing; do not offer an apply action when ineligible.

### G. Notifications and email
- Build a notification bell/list with unread count and mark-as-read.
- Subscribe only to the signed-in user's private topic `user:<id>:notifications` using the exact Realtime channel contract Agent 1 documents.
- On reconnect, reload from the `notifications` table.
- Respect email opt-in for student application/interview updates.
- Build Resend templates/sender in `src/lib/email/**`, but keep sending server-only.
- Do not send real emails in unit/e2e tests. If Resend credentials/domain are absent, show a safe not-configured state and continue in-app notifications.
- Respect the intended three-attempt retry model; do not build an uncontrolled background retry loop.

### H. Analytics definitions
Use these exact definitions:
- Active students/recruiters: active users in each role.
- Applications: `applications` rows grouped by status.
- Placed students: distinct students selected for at least one full-time job.
- Placement rate: placed students / active students × 100.
- Branch results: students, applications and placed students per branch.

Do not silently change these definitions. If the current schema lacks information needed to identify full-time jobs or a metric, record a schema-change request instead of guessing.

### I. UI quality
- Responsive desktop and mobile layouts; collapsible sidebar on smaller screens.
- Consistent visual language for student, recruiter and admin roles.
- Reuse shadcn/ui primitives; do not build a disconnected design system.
- Tables remain usable on narrow screens (horizontal scrolling where appropriate).
- Every data view has loading, empty and error states.
- Forms show field-level validation and accessible labels.
- Buttons must perform their stated action; do not leave inert placeholder buttons.
- Respect reduced motion and readable colour contrast.

### J. Tests
Add unit/integration/e2e coverage appropriate to the configured stack, including:
- Zod validators and email templates.
- Role-based route guards.
- Student cannot see another student's private profile/resume.
- Recruiter cannot access another recruiter's applicants.
- Admin-only pages/API export.
- Job approval and editing an approved job.
- Eligibility and duplicate-application rejection.
- Status changes and interview scheduling/cancellation.
- Resume file type/size validation and private signed URL access.
- Notification subscription isolation and reconnect reload.
- Email opt-in and missing-email-config behavior.
- CSV report authorization and expected columns.

Use fake data and only 3–4 dummy resumes for initial manual testing. Never send real emails or use real student data in automated tests.

## Analytics, routes and database contracts

The full role routes, 18-table schema, workflows, eligibility conditions, matching formula, notification matrix, security rules, deployment assumptions and exclusions are in the shared context above and in `docs/CampusConnect-System-Architecture.md`.

The **Agent 1 handoff document is authoritative for implementation-specific exports**: actual function signatures, RPC names/parameters, type shapes, Storage bucket names, and Realtime event details. If the written architecture and actual Agent 1 implementation disagree, do not silently patch the foundation. Record the mismatch and ask the owner to decide.

## Agent 2 completion gate

Do not claim completion until:
- All required public/auth/student/recruiter/admin routes exist and are navigable.
- Each protected route and Server Action checks the correct role/ownership.
- All primary workflows use the checked database functions and obey the schema contract.
- No non-functional buttons or fake successful mutations remain.
- Resumes are private and only accessible to authorized users.
- Notifications are isolated per user; email behavior is safe when not configured.
- Analytics and CSV definitions match the project specification.
- Available lint/typecheck/unit/e2e/build checks have actual recorded results.
- `docs/USER_GUIDE.md` explains how to run/test the prototype.
- `docs/AGENT_2_IMPLEMENTATION_REPORT.md` lists exact changed files, test results, blockers and manual follow-up.

## Required Agent 2 implementation report

Write `docs/AGENT_2_IMPLEMENTATION_REPORT.md` with:
1. Summary of implemented features.
2. Exact files created/changed.
3. Routes completed and any missing routes.
4. Which database RPCs/queries are called (use their exact handoff names).
5. Security checks performed and what could not be tested without credentials/data.
6. Test commands and exact pass/fail results.
7. Environment variables required (names only).
8. Email/Realtime status and any external configuration still needed.
9. Known bugs, unresolved issues and manual owner actions.
10. A clear manual smoke-test sequence for student, recruiter and admin.

## Final stop condition

After implementation and report, stop. Do not deploy, push to GitHub, apply remote migrations, modify Agent 1-owned files, or attempt a broad cross-project rewrite. Give the owner a concise, ordered list of any remaining manual work.

