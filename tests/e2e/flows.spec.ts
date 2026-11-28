import { expect, test } from "@playwright/test";

/**
 * Database-dependent end-to-end flows. These require:
 *   - a filled-in .env.local (hosted Supabase dev project)
 *   - migrations applied + seed run
 *   - three test accounts (student, recruiter, admin)
 *
 * They are SKIPPED (not failed) when the environment is absent, so the suite
 * stays green in an unconfigured checkout. Run `npx playwright install
 * chromium` once, fill .env.local, then `npm run test:e2e` to execute them.
 */
const liveEnvironment = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
);

test.describe("registration", () => {
  test.skip(!liveEnvironment, "requires a configured Supabase environment");

  test("public registration never offers an admin role", async ({ page }) => {
    await page.goto("/register");
    await expect(page.getByText(/admin accounts are created by the placement cell/i)).toBeVisible();
    const options = await page.locator('input[name="role"]').evaluateAll((inputs) =>
      inputs.map((input) => (input as HTMLInputElement).value),
    );
    expect(options).toEqual(["student", "recruiter"]);
  });
});
