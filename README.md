# CampusConnect

A student-developed placement portal prototype for TCET, Mumbai. **Not an officially approved TCET service.** Built with Next.js 16, TypeScript, Tailwind CSS + shadcn/ui, and Supabase (Postgres, Auth, Storage, Realtime).

The canonical project specification is [`docs/CampusConnect-System-Architecture.md`](docs/CampusConnect-System-Architecture.md).

## Current status

This repository contains the **Agent 1 foundation** only: project scaffold, the 18-table database schema as SQL migrations, Row Level Security, checked database functions, the auth guard layer, and shared types. Application pages and features are built by Agent 2 against [`docs/AGENT_1_FOUNDATION_HANDOFF.md`](docs/AGENT_1_FOUNDATION_HANDOFF.md). There are no pages yet, so `/` intentionally 404s.

## Setup (one-time, owner actions)

1. **Install dependencies** — `npm install`
2. **Environment** — copy `.env.example` to `.env.local` and fill in the values (names only are committed; never commit real keys).
3. **Supabase project** — create one development project (Mumbai region), then:
   ```bat
   npx supabase login
   npx supabase link --project-ref YOUR_PROJECT_REF
   npx supabase db push
   ```
   `supabase db push` is the only command that changes the hosted database, and it must only be run deliberately by the owner.
4. **Seed** — run `supabase/seed.sql` once in the Supabase SQL Editor. It inserts the owner-approved branch row. Then promote the first admin by email with the commented statement at the bottom of the same file.
5. **Types** — regenerate the database types from the linked project:
   ```bat
   npx supabase gen types typescript --linked > src/types/database.ts
   ```
   (`src/types/database.ts` is provisional until this is run.)
6. **Run** — `npm run dev` and open http://localhost:3000 (pages arrive with Agent 2's work).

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
- `supabase/seed.sql` — editable branch template + first-admin instructions
- `src/lib/supabase/` — browser / server / admin clients and the session-refresh helper
- `src/lib/auth.ts` — `getCurrentUser`, `checkRole`, `requireUser`, `requireRole`
- `src/proxy.ts` — session refresh and safe redirects only (never the authorization layer)
- `src/types/` — shared value lists (`app.ts`) and database types (`database.ts`)

## Documentation

- [`docs/CampusConnect-System-Architecture.md`](docs/CampusConnect-System-Architecture.md) — canonical specification
- [`docs/AGENT_1_FOUNDATION_HANDOFF.md`](docs/AGENT_1_FOUNDATION_HANDOFF.md) — the contract Agent 2 builds against
- [`docs/CampusConnect_Agent_1_ZCode_GLM_Brief.md`](docs/CampusConnect_Agent_1_ZCode_GLM_Brief.md) and [`docs/CampusConnect_Agent_2_DeepSeek_Harness_Brief.md`](docs/CampusConnect_Agent_2_DeepSeek_Harness_Brief.md) — the two agent briefs
- `docs/archive/` — superseded proposals (reference only)
