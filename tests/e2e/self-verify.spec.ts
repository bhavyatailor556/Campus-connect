import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { captureRestContext, getSession, restGet, signIn } from "./helpers";

/**
 * Autonomous behavioral verification for the 42P17 repair (criteria 3-6).
 *
 * Registers two FICTITIOUS test accounts through the real UI with
 * runtime-generated credentials (never printed, never committed), signs in
 * as each, and runs the authenticated REST privacy checks against the live
 * database. The admin account is owner-promoted and therefore stays
 * owner-verified (criteria 2 and 7).
 *
 * If the hosted project requires email confirmation, these accounts cannot
 * sign in without mailbox access: the failing sign-in is annotated and the
 * owner must confirm the two e2e users in the dashboard (Auth -> Users)
 * before re-running.
 */

test.describe.configure({ mode: "serial" });

const stamp = randomUUID().replaceAll("-", "").slice(0, 8);
// The hosted auth rejected reserved domains (example.com) — a mainstream
// domain with a randomized, non-existent local part passes validation and
// (when confirmations are disabled) needs no mailbox access.
const domain = process.env.E2E_EMAIL_DOMAIN ?? "gmail.com";
const student = {
  email: `cc.e2e.student.${stamp}@${domain}`,
  password: `Cc-${randomUUID().replaceAll("-", "").slice(0, 16)}!1`,
  fullName: "E2E Student (fictitious)",
};
const recruiter = {
  email: `cc.e2e.recruiter.${stamp}@${domain}`,
  password: `Cc-${randomUUID().replaceAll("-", "").slice(0, 16)}!1`,
  fullName: "E2E Recruiter (fictitious)",
};

/** Sign in, enriching failures with the visible error text for diagnosis. */
async function signInOrDiagnose(page: Page, email: string, password: string) {
  try {
    await signIn(page, email, password);
  } catch (error) {
    const body = await page.textContent("body").catch(() => "");
    const visibleError = body
      ?.match(/(Email not confirmed[^\n]*|Unable to load your account profile[^\n]*|Invalid email or password)/)
      ?.[0];
    throw new Error(
      visibleError ? `${(error as Error).message} — page showed: ${visibleError}` : (error as Error).message,
    );
  }
}

async function register(page: Page, role: "student" | "recruiter") {
  const account = role === "student" ? student : recruiter;
  await page.goto("/register");
  await page.getByLabel("Full name").fill(account.fullName);
  await page.getByLabel("Email").fill(account.email);
  await page.getByLabel("Password", { exact: true }).fill(account.password);
  await page.getByLabel("Confirm password").fill(account.password);

  if (role === "recruiter") {
    await page.getByRole("radio", { name: "Recruiter" }).check();
  } else {
    // Students choose a branch AND division; the seeded structure must
    // contain at least one branch with its A-D divisions.
    await page.getByLabel("Branch").click();
    const options = page.getByRole("option");
    await expect(options.first()).toBeVisible();
    await options.first().click();

    await page.getByLabel("Division").click();
    const divisions = page.getByRole("option");
    await expect(divisions.first()).toBeVisible();
    await divisions.first().click();
  }

  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/login\?registered=1/, { timeout: 15_000 });
}

test("registers a fictitious student and verifies dashboard + own-row privacy (criteria 3, 5)", async ({
  page,
}, testInfo) => {
  await register(page, "student");
  await signInOrDiagnose(page, student.email, student.password);
  await expect(page).toHaveURL(/\/student\/dashboard/, { timeout: 15_000 });
  await expect(page.getByRole("heading", { name: /Welcome,/ })).toBeVisible();
  testInfo.annotations.push({
    type: "evidence",
    description: "Student sign-in succeeded post-0007 and /student/dashboard loaded.",
  });

  // 42P17 fix proof: the authenticated REST read succeeds (previously it
  // failed inside the jobs↔applications policy cycle) and returns only the
  // caller's own rows.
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
    expect(row.student_id, `application ${row.id} belongs to the signed-in student`).toBe(sub);
  }
});

test("registers a fictitious recruiter and verifies dashboard + own-job privacy (criteria 4, 6)", async ({
  page,
}, testInfo) => {
  await register(page, "recruiter");
  await signInOrDiagnose(page, recruiter.email, recruiter.password);
  await expect(page).toHaveURL(/\/recruiter\/dashboard/, { timeout: 15_000 });
  await expect(page.getByRole("heading", { name: "Recruiter dashboard" })).toBeVisible();
  testInfo.annotations.push({
    type: "evidence",
    description: "Recruiter sign-in succeeded post-0007 and /recruiter/dashboard loaded.",
  });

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
