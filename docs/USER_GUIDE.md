# CampusConnect — User Guide

A student-developed placement portal prototype for TCET, Mumbai. **Not an officially approved TCET service.**

## 1. One-time setup (owner)

1. **Install & configure**
   ```bat
   npm install
   copy .env.example .env.local
   ```
   Fill `.env.local` with your existing Mumbai Supabase project's URL and publishable key (Project Settings → API). Add `SUPABASE_SECRET_KEY` (API → secret key) and any `CRON_SECRET` value. Resend values are optional — email stays safely disabled without them.

2. **Apply the database** (inspect first — never reset)
   ```bat
   npx supabase login
   npx supabase link --project-ref YOUR_PROJECT_REF
   npx supabase migration list        review what is applied
   npx supabase db push               applies supabase/migrations/0001–0005
   ```

3. **Seed** — run `supabase/seed.sql` once in the Supabase SQL Editor (adds the branch row; replace the template with the official branch list when confirmed).

4. **Create your admin** — register a normal account at `/register` (as a student or recruiter), then run the commented `update` statement at the bottom of `seed.sql` with your email.

5. **Dashboard settings**
   - Auth → URL Configuration → change the "Confirm signup" template to `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=signup`
   - Realtime → disable **Allow public access**
   - Add your deployed URL to the redirect allow-list before going live

6. **Run** — `npm run dev` → http://localhost:3000

## 2. Roles at a glance

| Role | What they do |
|---|---|
| **Student** | Register (choose branch) → complete profile (CGPA, roll no, marks, phone) → add skills → upload resume (PDF ≤ 2 MB) and certifications → browse jobs with match scores → apply with the active resume → track status and interviews → fix skill gaps |
| **Recruiter** | Create company profile → post jobs (title, type, description, min CGPA, deadline, allowed branches, required/preferred skills) → wait for admin approval → view applicants, open their resume (short-lived private link) → shortlist/reject → schedule/cancel/complete interviews → record final outcome |
| **Admin** | Review and approve/reject jobs (with note) → enable/disable accounts → publish drives, announcements, resources → monitor applications → view analytics and download CSV reports |

## 3. Key rules the app enforces (via the database)

- Public registration creates **students and recruiters only** — the first admin is promoted manually.
- New jobs are **pending**; only approved jobs are visible to students; editing an approved job sends it back to pending; only the owner can close.
- Eligibility (checked again at apply time): active account + approved open job + deadline open + CGPA ≥ minimum + branch allowed (empty list = any) + **all required skills** present (empty list = none) + active resume.
- One application per job per student; applications are created **only** through the database function.
- Status flow: `applied → shortlisted/selected/rejected`, `shortlisted → interview_scheduled (only via scheduling)`, `interview_scheduled → selected (interview must be completed) / rejected`. Selected/rejected are final.
- Interviews need a shortlisted application and a future time; cancelling returns the application to *shortlisted* and keeps the record; only the job owner acts.
- Match score = `100 × (2·matched required + matched preferred) ÷ (2·required + preferred)`, shown rounded (62.5 → 63); no score when a job lists no skills; skills match by exact name (spelling matters) and are **not** a prediction of selection.
- Resumes live in a private bucket; recruiters see a resume only after the student applied to **their** job, through a 60-second link.
- Announcements notify the chosen audience in-app (no email); job reviews and status/interview updates notify instantly, with email where the matrix says so and the student opted in.

## 4. Suggested demo walkthrough

1. **Student:** register → confirm email → sign in → profile (CGPA/branch) → skills → upload resume → open *Jobs* → job details (show eligibility checklist + score + gap) → apply.
2. **Recruiter (second browser/profile):** sign in → company → post job (set a required skill the student lacks) → *pending*.
3. **Admin:** sign in → Job review → approve the job → show the recruiter notification (bell) and the student seeing the job.
4. **Recruiter:** Applicants → open student resume → shortlist → Interview → schedule (future time) → mark completed (after the time) → select.
5. **Student:** watch the bell/notifications and application status change at each step; show Skill gaps page and Preparation resources.
6. **Admin:** Analytics (charts + branch table) → download *Applications CSV* and *Branch CSV*.
7. Point out security: register attempt with an admin role is impossible in the UI; direct API writes are blocked by RLS; disabled accounts lose access immediately.

## 5. Email dispatch (optional, after deployment)

The dispatcher claims pending notification emails, sends via Resend (idempotency key `cc-notification-<id>`) and records the result (max 3 attempts). It runs only when `RESEND_API_KEY` + `EMAIL_FROM` are set. Trigger it every 5 minutes with a cron calling `POST /api/cron/dispatch-emails` with header `Authorization: Bearer <CRON_SECRET>` (Supabase Cron or Vercel Cron). Without configuration nothing is claimed and in-app notifications keep working.

## 6. Verification commands

```bat
npm run lint        ESLint
npm run typecheck   TypeScript
npm test            59 unit tests
npm run build       production build
npm run test:e2e    Playwright (needs: npx playwright install chromium)
```

Full details and the implementation contract: `docs/AGENT_1_FOUNDATION_HANDOFF.md` and `docs/AGENT_2_IMPLEMENTATION_REPORT.md`.
