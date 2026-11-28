import "server-only";

import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

/**
 * Server client for Server Components, Server Actions and Route Handlers.
 * Carries the user's session via cookies, so RLS applies as the signed-in
 * user. Never import this file from a Client Component (`server-only` guard).
 *
 * A new client must be created per request.
 */
export async function createClient(): Promise<SupabaseClient<Database>> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !publishableKey) {
    throw new Error(
      "Supabase is not configured: set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env.local (see .env.example).",
    );
  }

  const cookieStore = await cookies();

  return createServerClient<Database>(url, publishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet, _headers) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options),
          );
        } catch {
          // Called from a Server Component, which cannot write cookies.
          // The session refresh in src/proxy.ts keeps cookies current.
        }
        // Note: `_headers` carries cache headers that must reach the HTTP
        // response when the app runs behind a CDN. Next.js marks cookie-writing
        // responses as dynamic, so they are intentionally not forwarded here.
      },
    },
  });
}
