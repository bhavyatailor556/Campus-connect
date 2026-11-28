import "server-only";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  RPC_ERROR_CODES,
  RPC_ERROR_MESSAGES,
  getDashboardPath,
  type AuthUser,
  type CheckRoleResult,
  type Role,
} from "@/types/app";

/**
 * Server-side authentication and role guards.
 *
 * Identity is verified with `getClaims()` (JWT signature verified, session
 * refreshed when close to expiry) — never with `getSession()`, which reads
 * cookies without validating them. The profile row is then loaded from the
 * database, so `role` and `is_active` always come from the source of truth.
 *
 * The proxy (src/proxy.ts) only refreshes sessions and redirects. Every
 * protected page, Server Action and Route Handler must call one of these
 * guards itself:
 *
 *   - Server Actions / Route Handlers: `const res = await checkRole("admin")`
 *     — never redirects, returns a structured result.
 *   - Pages: `const user = await requireRole("student")` — redirects on
 *     failure (login, own dashboard when the role is wrong).
 */

/** Verified current user, or null when not signed in / profile missing. */
export async function getCurrentUser(): Promise<AuthUser | null> {
  const supabase = await createClient();

  const { data, error } = await supabase.auth.getClaims();
  const userId = error ? null : (data?.claims.sub ?? null);
  if (!userId) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, full_name, email, role, is_active, email_opt_in")
    .eq("id", userId)
    .single();

  if (!profile) return null;

  return {
    id: profile.id,
    email: profile.email,
    fullName: profile.full_name,
    role: profile.role as Role,
    isActive: profile.is_active,
    emailOptIn: profile.email_opt_in,
  };
}

/**
 * Non-throwing role check for Server Actions and Route Handlers.
 * With no roles passed, only authentication and an active account are
 * required. RLS still protects the underlying data.
 */
export async function checkRole(...roles: Role[]): Promise<CheckRoleResult> {
  const user = await getCurrentUser();

  if (!user) {
    return {
      ok: false,
      code: RPC_ERROR_CODES.NOT_SIGNED_IN,
      message: RPC_ERROR_MESSAGES[RPC_ERROR_CODES.NOT_SIGNED_IN],
    };
  }
  if (!user.isActive) {
    return {
      ok: false,
      code: RPC_ERROR_CODES.ACCOUNT_DISABLED,
      message: RPC_ERROR_MESSAGES[RPC_ERROR_CODES.ACCOUNT_DISABLED],
    };
  }
  if (roles.length > 0 && !roles.includes(user.role)) {
    return {
      ok: false,
      code: RPC_ERROR_CODES.ROLE_NOT_ALLOWED,
      message: RPC_ERROR_MESSAGES[RPC_ERROR_CODES.ROLE_NOT_ALLOWED],
    };
  }
  return { ok: true, user };
}

/** For pages: any verified, active user. Redirects to /login otherwise. */
export async function requireUser(): Promise<AuthUser> {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  return user;
}

/**
 * For pages: verified user with one of the given roles.
 * - not signed in            -> /login
 * - account disabled         -> /login?error=account-disabled
 * - wrong role               -> that role's own dashboard
 * With no roles passed, any active signed-in user is accepted.
 */
export async function requireRole(...roles: Role[]): Promise<AuthUser> {
  const user = await requireUser();
  if (!user.isActive) {
    redirect("/login?error=account-disabled");
  }
  if (roles.length > 0 && !roles.includes(user.role)) {
    redirect(getDashboardPath(user.role));
  }
  return user;
}
