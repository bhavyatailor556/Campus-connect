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

# Agent 1 — ZCode / Z.ai GLM (RUN FIRST)

## Mission

You are **Agent 1**. You run first in **ZCode using the user's GLM model**. Build the stable project foundation, Supabase database schema/security, and shared backend primitives. Your output becomes the contract that Agent 2 (DeepSeek Harness) must use.

Do not attempt to build the complete website. Your job is to create the foundation and a precise handoff for Agent 2.

## Strict file ownership — Agent 1 only

You may create or edit only the following files/paths (plus additional migration files under your assigned migration directory if necessary):

### Root configuration and project setup
- `package.json` and `package-lock.json`
- `next.config.ts`
- `tsconfig.json`
- `postcss.config.mjs`
- `eslint.config.mjs` (or the compatible Next.js 16 ESLint config selected by the scaffold)
- `.gitignore`
- `.env.example`
- `components.json` (shadcn configuration)
- `vitest.config.ts`
- `playwright.config.ts` if Playwright is configured now
- `README.md`

### Shared app shell only
- `src/app/layout.tsx`
- `src/app/globals.css`
- `src/proxy.ts`

`src/app/layout.tsx` should provide the document shell, metadata and global providers only. Do not create landing, login, student, recruiter or admin pages; Agent 2 owns those.

### Supabase and authentication foundation
- `src/lib/supabase/client.ts`
- `src/lib/supabase/server.ts`
- `src/lib/supabase/admin.ts`
- `src/lib/supabase/proxy.ts` (session refresh helper if needed)
- `src/lib/auth.ts` (server-side user and role guard primitives)
- `src/types/database.ts`
- `src/types/app.ts` (shared role/status types if needed)

### Database source of truth
- `supabase/config.toml`
- `supabase/migrations/0001_tables.sql`
- `supabase/migrations/0002_security.sql`
- `supabase/migrations/0003_functions.sql`
- `supabase/migrations/0004_notifications.sql`
- `supabase/migrations/0005_storage.sql`
- `supabase/seed.sql`
- Any subsequent numbered migration under `supabase/migrations/` if genuinely required; explain why.

### Mandatory handoff document
- `docs/AGENT_1_FOUNDATION_HANDOFF.md`

Do not edit any other file/path. In particular, do not create pages, Server Actions, business UI, email templates, or application feature components.

## Implementation tasks

### A. Inspect and scaffold safely
1. Inspect repository files, current branch and `git status`.
2. If the repository is empty, scaffold Next.js 16 App Router + TypeScript. Do not create a nested second `campusconnect/` directory if already at the project root.
3. Select mutually compatible stable versions of Next.js 16, React, TypeScript, Tailwind, Supabase JS/SSR packages and planned project libraries. Do not blindly upgrade dependencies after scaffold.
4. Add the project's planned shared dependencies/tooling so Agent 2 does not need to edit `package.json`: Supabase JS/SSR, Zod, Recharts, Resend, shadcn prerequisites, Lucide icons, Vitest and Playwright (if configured). Use only what is needed; document choices.
5. Add scripts for development, build, lint, typecheck, unit tests, and end-to-end tests as applicable. Document exact script names in the handoff.
6. Make `.env.example` contain names only. Never create or copy real `.env.local` values.

### B. Build the database migrations
Create migrations matching the 18-table schema in the shared context. Follow the planned migration separation:
- `0001_tables.sql`: extensions only if needed, all 18 tables, keys, constraints, indexes, timestamps, statuses and relationships.
- `0002_security.sql`: grants, RLS enablement and role/ownership policies for every public table. Include the signup/profile trigger that permits only student/recruiter public roles and protects role/is_active from user modification.
- `0003_functions.sql`: eligibility helper, eligibility explanation/read function, checked apply function, job-owner status transition function, atomic interview scheduling/cancellation where appropriate, and deterministic matching/skill-gap functions.
- `0004_notifications.sql`: notification row creation and private per-user Realtime Broadcast setup/policies.
- `0005_storage.sql`: private resume/certification bucket(s), allowed types/size constraints where supported, and owner/related-recruiter/admin Storage policies.

Requirements:
- Use `auth.uid()` and database constraints appropriately.
- Revoke default execute rights for privileged functions and grant only the required roles.
- For every `SECURITY DEFINER` function, use a fixed safe `search_path` and explicit permission checks.
- Direct inserts/updates to `applications` and `interviews` must not bypass checked functions.
- Use a unique constraint on `(job_id, student_id)`.
- Keep jobs and accounts as closed/disabled records rather than deleting them.
- Ensure all public tables have RLS enabled and meaningful policies; do not leave tables unprotected.
- Preserve the private notification topic convention `user:<id>:notifications` and enforce that only the matching user can receive it.
- Recheck `is_active` in the relevant RLS/functions.
- Use identity columns for numeric IDs, UUIDs for user IDs, and `timestamptz` for timestamps.
- Do not add a status-history table or other planned extension.
- Do not invent official branch names or the college's skill catalogue. Use a clearly marked seed template/comments until the owner supplies the authoritative values.

### C. Define the shared Supabase client/auth contract
Implement browser, server and restricted admin clients with clear server/browser boundaries:
- Browser client uses only public URL + publishable key.
- Server client uses the SSR cookie adapter pattern supported by the installed `@supabase/ssr` version.
- Admin/secret client is marked server-only and must never be imported by client components.
- `src/proxy.ts` and its helper refresh sessions/perform safe route redirects only. They are not the sole authorization control.
- `src/lib/auth.ts` must expose a small documented API for obtaining the verified current user and enforcing a role/role set on the server. Use `getClaims()` as required by the architecture; do not authorize solely from `getSession()`.
- Pages and Server Actions will still have to call authorization helpers individually (Agent 2 implements them).

Choose the exact exported function names and signatures, then write them in `docs/AGENT_1_FOUNDATION_HANDOFF.md`. Do not leave Agent 2 guessing about function arguments, return values or redirect/error behavior.

### D. Types and migration workflow
- Prefer the official Supabase CLI type-generation command against the linked hosted dev project after migrations have been applied.
- Do not apply remote migrations, seed a hosted project, or link/change any real Supabase project unless the owner has explicitly supplied/confirmed its reference and authorized the operation.
- If no Supabase project is linked yet, create a clearly marked provisional `Database` type from the migration schema (no fabricated columns) so Agent 2 can proceed, and record the exact command the owner should run later to regenerate it from the hosted schema.
- Never include project URLs, database passwords, API keys or tokens in the handoff.

### E. Shared UI shell
- Put the proposed brand CSS variables in `src/app/globals.css`.
- Create a minimal clean `src/app/layout.tsx` with metadata and the global font/theme shell.
- Set up `components.json` and the styling utilities required by shadcn/ui.
- Do not create dashboard navigation or pages; Agent 2 owns those.

### F. Validation and finish
Run all available checks that do not require credentials or a remote database. Where remote DB checks are not possible, say so explicitly. Check formatting/lint, TypeScript, unit-test setup, and `npm run build` if the app shell allows it.

## Agent 1 completion gate

Do not claim completion until:
- The agreed root scaffold exists and package installation succeeds.
- All 18 tables are represented in ordered migrations.
- RLS is enabled and policies are present for every application table.
- The key database functions and grants are implemented or clearly listed as blocked.
- Storage is private and has the intended access rules.
- Supabase clients and role guards have documented exports.
- `.env.example` contains variable names only.
- Available lint/typecheck/build checks have actual recorded results.
- `docs/AGENT_1_FOUNDATION_HANDOFF.md` is complete.

## Required Agent 1 handoff contents

Write `docs/AGENT_1_FOUNDATION_HANDOFF.md` with:
1. Summary of completed foundation.
2. Exact owned files created/changed.
3. Exact exported Supabase client and auth helper names/signatures and examples.
4. Actual database table/column/status/function/RPC contract; include exact RPC names and parameter names/types.
5. RLS/security design summary and any limitations.
6. Storage bucket names, accepted types, size limit and policy behavior.
7. Realtime topic/event shape and subscription expectations.
8. Environment variable names only (never values).
9. Migration status: files created, whether applied to a hosted project, and what the owner must run manually.
10. Database type status (officially generated or provisional) and regeneration command.
11. Dependency and npm script list.
12. Commands run and exact pass/fail results.
13. Known issues, unresolved requirements and manual owner actions.
14. A clear statement: **Agent 2 may now start**, or **Agent 2 must wait because these blocking items remain**.

Stop after writing the handoff. Do not continue into Agent 2's assigned files.

