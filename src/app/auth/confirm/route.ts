import { type EmailOtpType } from "@supabase/supabase-js";
import { type NextRequest } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

/**
 * Email confirmation callback. The confirmation email links here with
 * `?token_hash=…&type=…` (Supabase template change documented in the
 * architecture). We exchange the hash for a session cookie and continue to
 * `next` — or back to /login with an error.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;

  // Open-redirect guard: only in-app paths, never protocol-relative URLs.
  // Default lands on the login page with a confirmation notice (the email
  // template links here without a `next`, so signup confirmations end there).
  const nextRaw = searchParams.get("next") ?? "/login?confirmed=1";
  const next = nextRaw.startsWith("/") && !nextRaw.startsWith("//") ? nextRaw : "/login?confirmed=1";

  if (tokenHash && type) {
    try {
      const supabase = await createClient();
      const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
      if (!error) {
        redirect(next);
      }
    } catch {
      // Supabase unconfigured or unreachable: treat as a failed confirmation
      // instead of surfacing a 500.
    }
  }

  redirect("/login?error=confirm-failed");
}
