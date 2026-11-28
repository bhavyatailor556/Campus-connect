import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Role } from "@/types/app";

/**
 * Session-refresh helper for src/proxy.ts (Next.js 16 proxy convention).
 *
 * Responsibilities, deliberately narrow:
 *   1. Refresh an expired Auth token by calling `getClaims()` and copying the
 *      refreshed cookies onto both the request and the response.
 *   2. Read the signed-in user's role and active flag so src/proxy.ts can
 *      redirect. The role lives in `profiles`, not in the JWT.
 *
 * This is NOT an authorization layer. Every page, Server Action and Route
 * Handler must independently verify the user with src/lib/auth.ts.
 */
export type ProxyUser = {
  id: string;
  role: Role | null;
  isActive: boolean;
};

export type UpdateSessionResult = {
  response: NextResponse;
  user: ProxyUser | null;
};

export async function updateSession(
  request: NextRequest,
): Promise<UpdateSessionResult> {
  let response = NextResponse.next({ request });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !publishableKey) {
    // Supabase not configured yet: pass requests through untouched. Page-level
    // guards remain responsible for every auth decision.
    return { response, user: null };
  }

  const supabase = createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value),
        );
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
      },
    },
  });

  // IMPORTANT: do not run any code between createServerClient and getClaims().
  const { data, error } = await supabase.auth.getClaims();
  const userId = error ? null : (data?.claims.sub ?? null);
  if (!userId) {
    return { response, user: null };
  }

  // RLS lets a user read their own profile row (including is_active), which is
  // exactly what the redirect decisions below need.
  const { data: profile } = await supabase
    .from("profiles")
    .select("id, role, is_active")
    .eq("id", userId)
    .single();

  if (!profile) {
    return { response, user: null };
  }

  return {
    response,
    user: {
      id: profile.id,
      role: (profile.role as Role) ?? null,
      isActive: profile.is_active ?? false,
    },
  };
}
