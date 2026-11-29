# CampusConnect

A student-developed placement portal prototype for TCET, Mumbai. **Not an officially approved TCET service.** Built with Next.js 16, TypeScript, Tailwind CSS + shadcn/ui, and Supabase (Postgres, Auth, Storage, Realtime).

The canonical project specification is [`docs/CampusConnect-System-Architecture.md`](docs/CampusConnect-System-Architecture.md).

## Current status

The public, student, recruiter and admin pages are implemented and run locally; the project is not deployed. The database has 19 tables across migrations 0001 to 0008, including four branches (IT, AIDS, AIML, CE) with divisions A to D. Email dispatch has been removed.

## Setup (one-time, owner actions)

1. **Install dependencies** — `npm install`
2. **Environment** — copy `.env.example` to `.env.local` and fill in the values (names only are committed; never commit real keys).
3. **Supabase project** — create one development project (Mumbai region), then:
   ```bat
   npx supabase login
   npx supabase link --project-ref YOUR_PROJECT_REF
   npx supabase db push --remote
   ```
   `supabase db push` is the only command that changes the hosted database, and it must only be run deliberately by the owner.
4. **Seed** - run `supabase/seed.sql` in the Supabase SQL Editor after the migrations. It adds the four branches and their 16 divisions and is safe to re-run. Then promote the first admin by email with the commented statement at the bottom of the same file.
5. **Types** — regenerate the database types from the linked project:
   ```bat
   npx supabase gen types typescript --linked > src/types/database.ts
   ```
   (`src/types/database.ts` is provisional until this is run.)
6. **Run** — `npm run dev` and open http://localhost:3000.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the Next.js dev server |
| `npm run build` | Production build |
| `npm run start` | Serve the production build |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript, no emit |
| `npm test` | Unit tests (Vitest, `tests/unit/**`) |
| `npm run test:watch` | Vitest in watch mode |
| `npm run test:e2e` | Playwright end-to-end tests (`tests/e2e/**`; run `npx playwright install chromium` once first) |

## Where things live

- `supabase/migrations/` — the database, as ordered SQL migrations (tables → security → functions → notifications → storage)
- `supabase/seed.sql` — branch and division seed data + first-admin instructions
- `src/lib/supabase/` — browser / server / admin clients and the session-refresh helper
- `src/lib/auth.ts` — `getCurrentUser`, `checkRole`, `requireUser`, `requireRole`
- `src/proxy.ts` — session refresh and safe redirects only (never the authorization layer)
- `src/types/` — shared value lists (`app.ts`) and database types (`database.ts`)

## Documentation

- [`docs/CampusConnect-System-Architecture.md`](docs/CampusConnect-System-Architecture.md) — canonical specification
- [`docs/AGENT_1_FOUNDATION_HANDOFF.md`](docs/AGENT_1_FOUNDATION_HANDOFF.md) — the contract Agent 2 builds against
- [`docs/CampusConnect_Agent_1_ZCode_GLM_Brief.md`](docs/CampusConnect_Agent_1_ZCode_GLM_Brief.md) and [`docs/CampusConnect_Agent_2_DeepSeek_Harness_Brief.md`](docs/CampusConnect_Agent_2_DeepSeek_Harness_Brief.md) — the two agent briefs
- `docs/archive/` — superseded proposals (reference only)
