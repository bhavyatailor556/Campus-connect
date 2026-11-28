import { expect, test, type Page } from "@playwright/test";

/**
 * RLS regression suite (audit criteria 2-7) — automates the owner's browser
 * checklist: three role sign-ins, plus direct REST privacy checks against
 * the previously failing access path (authenticated /rest/v1 reads).
 *
 * SKIPPED unless the owner provides test credentials in the SHELL
 * environment (never committed, never printed):
 *
 *   set E2E_ADMIN_EMAIL=<admin test email>
 *   set E2E_ADMIN_PASSWORD=<password>
 *   set E2E_STUDENT_EMAIL=... / E2E_STUDENT_PASSWORD=...
 *   set E2E_RECRUITER_EMAIL=... / E2E_RECRUITER_PASSWORD=...
 *   npm run test:e2e
 *
 * Requires `npx playwright install chromium` once and a configured
 * .env.local (migrations applied, accounts confirmed + active).
 *
 * The Supabase URL and publishable key are captured from the app's own
 * browser-side /rest/v1 request (the notification bell's unread-count query)
 * — no secrets are added to the environment.
 */

type Role = "admin" | "student" | "recruiter";

const accounts: Record<Role, { email?: string; password?: string }> = {
  admin: {
    email: process.env.E2E_ADMIN_EMAIL,
    password: process.env.E2E_ADMIN_PASSWORD,
  },
  student: {
    email: process.env.E2E_STUDENT_EMAIL,
    password: process.env.E2E_STUDENT_PASSWORD,
  },
  recruiter: {
    email: process.env.E2E_RECRUITER_EMAIL,
    password: process.env.E2E_RECRUITER_PASSWORD,
  },
};

const allConfigured = (Object.keys(accounts) as Role[]).every(
  (role) => accounts[role].email && accounts[role].password,
);

/** Sign in through the real login form; resolves on the role dashboard. */
async function signIn(page: Page, role: Role) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(accounts[role].email!);
  await page.getByLabel("Password").fill(accounts[role].password!);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(new RegExp(`/${role}/dashboard`), { timeout: 15_000 });
}

/**
 * The role dashboards fetch the unread-notification count from the browser,
 * so visiting a dashboard emits a /rest/v1 request carrying the publishable
 * key and revealing the project origin. Start the listener BEFORE calling.
 */
async function captureRestContext(
  page: Page,
  dashboardUrl: string,
): Promise<{ apikey: string; origin: string }> {
  const captured = new Promise<{ apikey: string; origin: string }>((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error("no /rest/v1 request observed while loading the dashboard")),
      20_000,
    );
    page.on("request", (request) => {
      if (!request.url().includes("/rest/v1/")) return;
      const apikey = request.headers()["apikey"];
      if (!apikey) return;
      clearTimeout(timer);
      resolve({ apikey, origin: new URL(request.url()).origin });
    });
  });
  void page.goto(dashboardUrl).catch(() => undefined);
  return captured;
}

/**
 * Supabase SSR stores the session as base64 JSON in chunked cookies named
 * sb-<ref>-auth-token[.N]. Decode to the JWT and pull `sub` + access_token.
 */
async function getSession(page: Page) {
  const chunks = (await page.context().cookies())
    .filter((cookie) => /sb-.*-auth-token(\.\d+)?$/.test(cookie.name))
    .sort((a, b) => {
      const indexA = Number(a.name.split(".").pop());
      const indexB = Number(b.name.split(".").pop());
      return (Number.isNaN(indexA) ? 0 : indexA) - (Number.isNaN(indexB) ? 0 : indexB);
    })
    .map((cookie) => cookie.value)
    .join("");
  const raw = decodeURIComponent(chunks).replace(/^base64-/, "");
  const session = JSON.parse(Buffer.from(raw, "base64").toString("utf8"));
  const accessToken: string = session.access_token ?? session.currentSession?.access_token;
  const sub: string = session.user?.id ?? session.sub;
  expect(accessToken, "session access_token").toBeTruthy();
  expect(sub, "session user id").toBeTruthy();
  return { accessToken, sub };
}

/** Authenticated PostgREST read as the signed-in role. */
async function restGet(
  page: Page,
  rest: { apikey: string; origin: string },
  accessToken: string,
  path: string,
): Promise<{ status: number; json: unknown[] }> {
  const response = await page.request.get(`${rest.origin}${path}`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      apikey: rest.apikey,
      Accept: "application/json",
    },
  });
  return { status: response.status(), json: (await response.json()) as unknown[] };
}

test.describe("RLS regression (criteria 2-7)", () => {
  test.skip(!allConfigured, "set E2E_ADMIN_/STUDENT_/RECRUITER_ credentials to run");

  test("admin signs in and reaches /admin/dashboard with administrative data (criteria 2, 7)", async ({
    page,
  }) => {
    await signIn(page, "admin");
    await expect(page.getByRole("heading", { name: "Placement summary" })).toBeVisible();
    await page.goto("/admin/applications");
    await expect(page.getByRole("heading", { name: /Applications/i })).toBeVisible();

    const rest = captureRestContext(page, "/admin/dashboard");
    const { accessToken } = await getSession(page);
    const restContext = await rest;
    const { status, json } = await restGet(
      page,
      restContext,
      accessToken,
      "/rest/v1/applications?select=id",
    );
    expect(status).toBe(200);
    expect(Array.isArray(json)).toBe(true);
  });

  test("student signs in and reaches /student/dashboard (criterion 3)", async ({ page }) => {
    await signIn(page, "student");
    await expect(page.getByRole("heading", { name: /Welcome,/ })).toBeVisible();
  });

  test("recruiter signs in and reaches /recruiter/dashboard (criterion 4)", async ({ page }) => {
    await signIn(page, "recruiter");
    await expect(page.getByRole("heading", { name: "Recruiter dashboard" })).toBeVisible();
  });

  test("student REST read returns only their own applications (criterion 5)", async ({ page }) => {
    await signIn(page, "student");
    const rest = captureRestContext(page, "/student/dashboard");
    const { accessToken, sub } = await getSession(page);
    const restContext = await rest;
    const { status, json } = await restGet(
      page,
      restContext,
      accessToken,
      "/rest/v1/applications?select=id,student_id",
    );
    expect(status).toBe(200);
    for (const row of json as { id: number; student_id: string }[]) {
      expect(row.student_id, `application ${row.id}`).toBe(sub);
    }
  });

  test("recruiter REST read returns only applications to their own jobs (criterion 6)", async ({
    page,
  }) => {
    await signIn(page, "recruiter");
    const rest = captureRestContext(page, "/recruiter/dashboard");
    const { accessToken, sub } = await getSession(page);
    const restContext = await rest;

    const { status: jobsStatus, json: ownJobs } = await restGet(
      page,
      restContext,
      accessToken,
      `/rest/v1/jobs?select=id&posted_by=eq.${sub}`,
    );
    expect(jobsStatus).toBe(200);
    const ownJobIds = new Set((ownJobs as { id: number }[]).map((row) => row.id));

    const { status: appStatus, json: applications } = await restGet(
      page,
      restContext,
      accessToken,
      "/rest/v1/applications?select=id,job_id",
    );
    expect(appStatus).toBe(200);
    for (const row of applications as { id: number; job_id: number }[]) {
      expect(ownJobIds.has(row.job_id), `application ${row.id} belongs to an own job`).toBe(true);
    }
  });
});
