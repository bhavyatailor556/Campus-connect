import { expect, type Page } from "@playwright/test";

/**
 * Shared e2e helpers: real-form sign-in, REST context capture from the app's
 * own browser requests, session decoding, and authenticated PostgREST reads.
 */

export async function signIn(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

export async function expectDashboard(page: Page, role: "student" | "recruiter" | "admin") {
  await expect(page).toHaveURL(new RegExp(`/${role}/dashboard`), { timeout: 15_000 });
}

/**
 * Role dashboards fetch the unread-notification count from the browser, so
 * visiting a dashboard emits a /rest/v1 request carrying the publishable key
 * and revealing the project origin. Start the listener BEFORE navigating.
 */
export async function captureRestContext(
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
export async function getSession(page: Page) {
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
export async function restGet(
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
