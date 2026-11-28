/**
 * Flat failed-sign-in lockout (owner decision, 2026-11-29): 6 wrong password
 * attempts for one email lock that email for 30 minutes. Deliberately simple:
 *
 *  - tracked in server memory (clears when the server restarts) — no schema
 *    change, no nineteenth table;
 *  - keyed per EMAIL, not per IP, so one user's failures never lock out a
 *    classmate on the same college network;
 *  - a successful sign-in clears the counter (clearSigninFailures).
 *
 * This layers UNDER Supabase's own per-IP rate limiter, which stays active in
 * the dashboard and cannot be changed from application code.
 */

export const MAX_FAILED_SIGNINS = 6;
export const SIGNIN_LOCKOUT_MS = 30 * 60 * 1000;

const loginFailures = new Map<string, { count: number; lockedUntil: number }>();

function prune() {
  const now = Date.now();
  for (const [key, state] of loginFailures) {
    if (state.lockedUntil && state.lockedUntil <= now) loginFailures.delete(key);
  }
  if (loginFailures.size > 500) loginFailures.clear(); // prototype-scale safety valve
}

function keyFor(email: string): string {
  return email.trim().toLowerCase();
}

/** Minutes remaining on an email's lockout, or null when not locked. */
export function signinLockRemainingMinutes(email: string): number | null {
  prune();
  const state = loginFailures.get(keyFor(email));
  if (!state?.lockedUntil) return null;
  const remainingMs = state.lockedUntil - Date.now();
  return remainingMs > 0 ? Math.ceil(remainingMs / 60_000) : null;
}

/** Count one wrong-password attempt; locks the email at 6 failures. */
export function recordSigninFailure(email: string): void {
  prune();
  const key = keyFor(email);
  const state = loginFailures.get(key) ?? { count: 0, lockedUntil: 0 };
  state.count += 1;
  if (state.count >= MAX_FAILED_SIGNINS) {
    state.lockedUntil = Date.now() + SIGNIN_LOCKOUT_MS;
    state.count = 0;
  }
  loginFailures.set(key, state);
}

/** Successful sign-in: forget the email's failure counter. */
export function clearSigninFailures(email: string): void {
  loginFailures.delete(keyFor(email));
}

/** Test helper: reset all in-memory lockout state. */
export function resetSigninLockoutForTests(): void {
  loginFailures.clear();
}
