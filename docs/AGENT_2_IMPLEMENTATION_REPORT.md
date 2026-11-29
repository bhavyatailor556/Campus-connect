# Agent 2 Implementation Report — CampusConnect

Written by the primary implementation agent (GLM 5.3 Flash) on 2026-11-28. Covers Phases 3 + 4 (M1–M6) built on top of the Agent 1 foundation and Phases 1–2.

## 1. Completed features

**Public & auth (Phase 2):** landing page, about page, login, registration (student/recruiter only, branch dropdown from the anon-readable `branches` table), `/auth/confirm` token-hash flow with open-redirect guard, sign-in/-out with database-role dashboard routing.

**Student portal:** dashboard (recommended jobs, close matches, announcements, drives, unread count); profile (academic details, branch, CGPA bounds 0–10, percentages, phone, email opt-in); custom skills (add/remove, find-or-create with case normalisation); resume upload/replace/activate/deactivate/delete with random `<uid>/uuid.pdf` private-storage paths and 60-second self-view links; certifications CRUD with optional file; job search/filter/sort by match; job details with eligibility checklist, match score, skill gap and apply dialog (active-resume picker) via `apply_to_job`; applications tracking; interviews (upcoming/history); skill-gap analysis with tagged resources; preparation resources; notifications with mark read/unread + mark-all.

**Recruiter portal:** dashboard with status counts; contact + company profile (create/edit, unique name handling); job create/edit/close with criteria editors (branches, required/preferred custom skills) — company resolved server-side, edit of an approved job auto-reverts to pending (DB trigger), close confirms; applicants table (own jobs only) with branch/CGPA/application status; short-lived signed resume links (ownership-checked); status changes via `update_application_status` (approved graph surfaced in UI); interview schedule/cancel/complete with time gating; notifications.

**Admin portal:** placement summary; users (filter by role, enable/disable via `admin_set_user_active`, self-toggle rejected by the RPC); job review (approve / reject with note — content edits by admins rejected by the guard trigger); drives / announcements (audience fan-out via DB trigger) / resources (optional skill tag) — **create + update only, per the approved schema** (no DELETE grants exist); applications monitor (read-only); analytics with the exact definitions (Recharts: applications by status, branch-wise bars, status share) + branch table; `/api/reports` CSV (applications + placement-by-branch, RFC-4180 escaping, admin-only); notifications.

**Cross-cutting:** private realtime notification topic (`user:<id>:notifications`, event `new_notification`) with bell badge, toast on arrival, DB reload on reconnect; server-only email dispatcher (claim lease → Resend send with `cc-notification-<id>` idempotency key → `record_email_result`, 3-attempt terminal failure, **no claims while unconfigured**); `/api/cron/dispatch-emails` with constant-time `CRON_SECRET` compare.

## 2. CRUD coverage matrix

| Module | Create | Read | Update | Delete / alternative |
|---|---|---|---|---|
| Student profiles | sign-up trigger | ✔ (self / admin / own-job recruiters) | ✔ | disabled accounts, no deletes |
| Skills | `find_or_create_skills` | ✔ | ✔ (list replace) | ✔ (own rows) |
| Resumes | ✔ upload | ✔ (owner / admin / submitting recruiters) | ✔ (activate/deactivate) | ✔ delete (FK-guarded: attached → deactivate instead) |
| Certifications | ✔ | ✔ | ✔ | ✔ |
| Recruiter profiles | sign-up trigger | ✔ | ✔ | n/a |
| Company profiles | ✔ | ✔ | ✔ | not in schema |
| Jobs | ✔ (pending) | ✔ | ✔ (edit → auto-pending) | close (terminal, no reopen in v1) |
| Applications | `apply_to_job` RPC | ✔ | `update_application_status` RPC (approved graph) | rejection only |
| Interviews | `schedule_interview` RPC | ✔ | cancel + reschedule (cancelled record retained; one scheduled at a time) | `cancel_interview` / `complete_interview` |
| Placement drives | ✔ | ✔ | ✔ | **not permitted by schema** (no DELETE grant/policy) |
| Announcements | ✔ | ✔ | ✔ | **not permitted by schema** |
| Resources | ✔ | ✔ | ✔ | **not permitted by schema** |
| User management | manual (first admin) | ✔ | enable/disable via RPC | disabled, never deleted |
| Notifications | DB triggers | ✔ | ✔ mark read/unread (`is_read` column grant only) | expiry by realtime retention |

The three DELETE gaps are a **documented schema decision**, not an omission: the approved security migration grants no DELETE on those tables. Adding deletion would need an owner-approved migration.

## 3. Architecture summary

- Server Components for reads; mutations via `"use server"` actions in `src/actions/**` (Zod-validated, `checkRole`-guarded, structured `FormResult`s — no throws for expected failures).
- All protected writes go through the Agent 1 checked RPCs; zero direct client writes to `applications`, `interviews` or `notifications` (verified by grep, §5).
- Role layouts (`student/recruiter/admin`) are `force-dynamic` (Next 16 prerenders cookie pages at build time otherwise) and provide `AppShell` after `requireRole`.
- Reads in `src/lib/queries/**` always run under the caller's RLS (server client); the admin client exists only for the email dispatcher.

## 4. Database integration status

Migrations 0001–0005 + seed.sql are **written, syntax-verified (real PostgreSQL parser) and consistency-checked** against `src/types/database.ts` (18 tables, column-by-column) — **not applied to the hosted project** (owner-controlled step; inspect `supabase migration list` first, then `db push`). `src/types/database.ts` remains provisional until the owner regenerates: `npx supabase gen types typescript --linked > src/types/database.ts`.

## 5. Security verification (code-level, all verified)

| Check | Result |
|---|---|
| Secret env vars referenced only in server-only files (`admin.ts`, `sender.ts`, cron route) | ✔ grep-verified |
| `server-only` guards on auth/server/admin/sender/dispatcher | ✔ |
| Direct writes to `applications` / `interviews` / `notifications.insert` | ✔ none found |
| `notifications` writes limited to `is_read` (own rows) | ✔ |
| `checkRole` in every mutation action file (auth actions are the public entries; the sign-up trigger rejects admin roles server-side) | ✔ |
| Admin client imported only by the email dispatcher | ✔ |
| No `NEXT_PUBLIC_*` variables beyond URL/publishable key | ✔ |
| Proxy 401s unauthenticated `/api/*`; `/api/reports` and cron endpoint re-check role/secret internally | ✔ |
| Recruiter cannot self-approve or reach others' applicants | ✔ (DB trigger + RLS; enforced server-side) |
| Disabled accounts: rejected in `checkRole`, every RPC, and bounced by the proxy | ✔ |

**RLS/runtime behaviour (policies, trigger effects, storage enforcement, realtime delivery) is NOT yet executed against a live database** — see §8.

## 6. Test results (actual commands and output)

| Command | Result |
|---|---|
| `npm run lint` | PASS — 0 errors, 0 warnings |
| `npm run typecheck` | PASS |
| `npm test` (Vitest) | PASS — **59/59** across 6 files: nav config (7), validation incl. boundaries (31), email templates (6), CSV escaping + placement-rate helper (10), RPC error mapping (4), dispatcher with mocked admin client/Resend (3: happy path with idempotency keys, failure recording, no-claim-when-unconfigured) |
| `npm run build` | PASS — 28 dynamic routes (all three portals, `/auth/confirm`, `/register`, both API routes) + 3 static pages; proxy registered |
| `npx playwright test --list` | PASS — 6 specs listed |
| Playwright **execution** | **NOT RUN** — browsers not installed (owner runs `npx playwright install chromium`); DB-dependent specs are skipped automatically without `.env.local`. Written specs: public smoke (landing/about/login, redirect + proxy 401 — runnable now once browsers are installed) and gated flows (registration admin-role absence) |
| Dev-server smoke | PASS earlier in the phase sequence: `/` 200, `/about` 200, `/login` 200, `/register` 200 (graceful branch-unavailable state), `/auth/confirm` bad token → 302 `/login?error=confirm-failed`, open-redirect attempt sanitised, `/api/*` unauthenticated → proxy JSON 401 |

## 7. Commit inventory

| Checkpoint | Commit | Contents |
|---|---|---|
| Agent 1 | `01e3269` | foundation (pre-existing) |
| Phase 1 | `f1c82e1` | design system, AppShell, states, toast, nav config |
| Phase 2 | `479af87` | validation, auth actions, public/auth pages |
| M1 | `3ee1595` | student profile, skills, resume/cert management |
| M2 | `891e59b` | student jobs, applications, gaps, dashboard |
| M3 | `c698b83` | recruiter portal |
| M4 | `499d90b` | admin portal, analytics, CSV |
| M5 | `5360b66` | realtime notifications + email dispatch |
| M6 | *(this commit)* | tests, security sweep, docs |

All local on `main`. **Nothing pushed, nothing deployed, no hosted-database change, `.zcode/` preserved, `package.json` unchanged since Agent 1** (one shadcn component added from the already-installed `radix-ui` package; verified via diff).

## 8. Outstanding owner actions (ordered, no secrets in chat)

1. `npx supabase login` → link the **existing** Mumbai project → `npx supabase migration list` (inspect) → `npx supabase db push` → run `supabase/seed.sql` once (replace the branch template with the official list) → register → promote the first admin (seed.sql footer)
2. Fill `.env.local` (URL, publishable key, `SUPABASE_SECRET_KEY`, `CRON_SECRET`; Resend optional) — existence is checked, never contents
3. Dashboard: confirm-signup template → `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=signup`; Realtime → disable "Allow public access"
4. `npx playwright install chromium`, then `npm run test:e2e` with `.env.local` present
5. Live verification pass (the checklist below) before the demo
6. Optional: Resend verified domain + `EMAIL_FROM`; 5-minute cron → `POST /api/cron/dispatch-emails` with `Authorization: Bearer <CRON_SECRET>`; Vercel env vars + region `bom1` at deployment (explicit approval)

**Live verification checklist (after setup):** register student/recruiter (admin metadata must fail) → confirm → login redirects by role → profile/skills/resume upload (verify private path + one-active rule) → recruiter posts job (pending) → admin approves (recruiter notified, email if configured) → student applies (eligible + CC001/CC002 paths) → recruiter shortlists → schedules (future time; CC012 on past time) → cancels (back to shortlisted) → reschedules → completes (CC012 before the time) → selects (CC011 without completion; works after) → bell delivers live on a second browser → mark all read → admin: disable an account (immediate lockout) → analytics + both CSVs download.

## 9. Known limitations

- Custom skills match by exact normalised name — synonyms ("JS" vs "JavaScript") do not match (documented product decision).
- Realtime broadcast is best-effort: if no WebSocket client has connected that day, the first notification arrives via navigation/reconnect reload instead of live push (the table is always the source of truth).
- No DELETE for drives/announcements/resources (schema contract); no application status history (no such table in the approved schema — current status + `updated_at` shown); jobs cannot be reopened after closing.
- Password reset is not in the v1 route set; recovery links land on `/login?confirmed=1`.
- `profiles.email` is copied at sign-up and not re-synced when the auth email changes.
- E2E specs for database flows are written but unexecuted until the owner environment exists; runtime RLS/trigger/storage/realtime behaviour is therefore verified at code level only.

## 9b. RLS recursion repair (owner-approved application, 2026-11-28)

After first use, sign-in failed post-password-check with `42P17: infinite recursion detected in policy for relation "applications"`. Root cause: `jobs_select_role_scoped` (student branch) read `applications` while `applications_select_own_job_owner_or_admin` (owner branch) read `jobs` — a mutual cycle with RLS applied on both; satellite policies reading those tables made it reachable for every role, including the admin profile lookup.

**Fix — `0007_rls_recursion_fix.sql` (applied to the hosted project with explicit owner approval via `db push --remote --yes`):** two SECURITY DEFINER helpers (`cc_student_applied_to_job(job)`, `cc_caller_owns_application_job(application)`) replace the two cross-table reads; both policies recreated with identical predicates. Each helper answers one boolean about the caller's own relationship (definer = table owner → no RLS re-entry), fixed `search_path = ''`, `EXECUTE` granted to `authenticated` only. RLS stays enabled on all 18 tables; nothing else changed. Also integrated the debugging-session fixes: `0006_branches_authenticated_read.sql` (grants `branches` SELECT to `authenticated` — policy permitted it, the grant was missing) and sign-in profile-lookup error logging.

**Verification:** lint/typecheck clean, 59/59 unit tests, build pass, all 8 SQL files parse, structural consistency holds (18 tables/RLS/48 policies), remote migration history shows 0001–0007 applied and nothing pending. **Role sign-in verification (admin/student/recruiter dashboards) is performed by the owner in the browser** — CLI has no role-scoped SQL path.

## 9a. Post-audit corrections (owner-approved, 2026-11-28)

A final read-only audit at `e0a58e5` produced findings the owner approved for correction (all made **before** the first `db push`, so migration history stays clean):

- **F-1 (High)** — `job_criteria_guard` (0002) read `NEW` on DELETE, which raises *record "new" is not assigned yet* in PL/pgSQL and would have broken job-editing (criteria deletion). Now branches on `TG_OP`.
- **F-2 (Medium)** — `company_id` removed from the `recruiter_profiles` INSERT/UPDATE column grants; company association now runs only through the new checked function `link_recruiter_company` (0003): the caller may link a company they created or an **unclaimed** company — nobody can take over another recruiter's company. `saveCompanyAction` uses the RPC.
- **F-3 (Medium)** — `jobs_guard` now blocks admins from moving a **closed** job to any other status (reopen was not an approved transition).
- **F-6 (Low)** — `JobForm` navigates in a success `useEffect` instead of during render.
- **F-7 (Low)** — `job_branches`/`job_skills` student SELECT policies now also cover **applied** jobs (criteria stay visible after close/expiry, mirroring the `jobs` policy).
- **F-9 (Info)** — route count corrected to 28 dynamic + 3 static.

Deferred by owner decision: F-4 (friendly duplicate-resume message), F-5 (double notification on interview scheduling), F-8 (UUID pre-check in a storage policy cast). `src/types/database.ts` gained the `link_recruiter_company` entry to match the new DDL.

## 10. Demonstration readiness

**Ready for the demo once §8 steps 1–4 are done (~30–45 minutes of owner actions).** The full three-role walkthrough in `docs/USER_GUIDE.md` §4 exercises every implemented feature end-to-end; local checks (lint/typecheck/59 unit tests/production build) are all green at the final commit.

## Update 2026-11-29: branches and divisions

Earlier sections are kept as history. This update supersedes them where they differ.

- Migration `0008_branch_divisions.sql` is applied to the hosted project and `seed.sql` has been run: IT, AIDS, AIML and CE, each with divisions A to D. The database now has 19 tables.
- New student sign-ups must supply a branch and a matching division (enforced by the database). Existing students may have no division.
- A division cannot be saved without a branch. Client roles can only read `divisions`.
- Email dispatch was removed. Placement drives remain visible to everyone.
- Local checks: lint, typecheck, 62 unit tests and build passed.
- Owner browser checks passed: registration, student profile, admin users and analytics, job approval, application, recruiter applicant and interview views.
- Not tested: blocking an IT student from an AIML-only job, thorough cross-account access checks, Playwright end-to-end tests.
- `src/types/database.ts` is still hand-written.
