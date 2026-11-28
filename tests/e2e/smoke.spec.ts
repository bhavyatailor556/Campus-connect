import { expect, test } from "@playwright/test";

/**
 * Public-page smoke test — runs without any Supabase configuration.
 * Database-dependent end-to-end flows live in flows.spec.ts and are skipped
 * unless a configured environment exists.
 */
test("landing page renders the wordmark and disclaimer", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /CampusConnect|placement portal/i })).toBeVisible();
  await expect(page.getByText(/not an officially approved TCET system/i)).toBeVisible();
  await expect(page.getByRole("link", { name: "Sign in" })).toBeVisible();
});

test("about page renders", async ({ page }) => {
  await page.goto("/about");
  await expect(page.getByRole("heading", { name: "About CampusConnect" })).toBeVisible();
  await expect(page.getByText(/student-developed prototype/i).first()).toBeVisible();
});

test("login page renders the sign-in form", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByLabel("Email")).toBeVisible();
  await expect(page.getByLabel("Password")).toBeVisible();
  await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
});

test("unauthenticated visitors are redirected from role areas", async ({ page }) => {
  await page.goto("/student/dashboard");
  await expect(page).toHaveURL(/\/login\?next=%2Fstudent%2Fdashboard/);
  await page.goto("/admin/users");
  await expect(page).toHaveURL(/\/login\?next=%2Fadmin%2Fusers/);
});

test("unauthenticated API calls receive JSON 401 from the proxy", async ({ request }) => {
  const response = await request.get("/api/reports?type=applications");
  expect(response.status()).toBe(401);
});
