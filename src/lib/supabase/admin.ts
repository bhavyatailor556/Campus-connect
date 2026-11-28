import "server-only";

import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

/**
 * Admin client using SUPABASE_SECRET_KEY (the secret key). Bypasses RLS.
 *
 * SERVER ONLY — never import from a Client Component, never pass its results
 * to the browser. Allowed uses are deliberately narrow:
 *   - the email dispatcher (claim pending notifications, send via Resend,
 *     record results) — Agent 2 implements it in src/lib/email/**
 *   - the Supabase Cron-called Route Handler that runs the dispatcher
 *
 * Throws a clear error when the secret key is missing so callers can report
 * "email not configured" instead of crashing.
 */
export function createAdminClient(): SupabaseClient<Database> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secretKey) {
    throw new Error(
      "SUPABASE_SECRET_KEY is not set — the admin client is unavailable and email dispatch stays disabled.",
    );
  }
  return createSupabaseClient<Database>(url, secretKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
