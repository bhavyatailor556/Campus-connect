import { defineConfig, devices } from "@playwright/test";

/*
 * End-to-end tests live in tests/e2e/**. They exercise the real app started
 * with `npm run dev`, which connects to the hosted Supabase project — so a
 * filled-in .env.local is required before running them.
 *
 * Playwright browsers are NOT pre-installed by this project. Run
 * `npx playwright install chromium` once before the first run.
 */
export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 30_000,
  use: {
    baseURL: "http://localhost:3000",
    ...devices["Desktop Chrome"],
  },
  webServer: {
    command: "npm run dev",
    url: "http://localhost:3000",
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
