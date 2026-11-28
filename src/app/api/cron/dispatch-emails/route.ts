import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { dispatchPendingEmails } from "@/lib/email/dispatcher";

/**
 * Cron entry point for the email dispatcher (Supabase Cron / Vercel Cron,
 * configured by the owner after deployment — never activated from here).
 *
 * Security: POST only, Authorization: Bearer <CRON_SECRET> compared in
 * constant time (hash both sides first so length differences cannot leak).
 * GET is rejected; the handler never echoes configuration values.
 */
export async function POST(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return NextResponse.json(
      { error: "Email dispatch is not configured (missing CRON_SECRET)." },
      { status: 503 },
    );
  }

  const header = request.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  const a = createHmac("sha256", "cc-cron").update(header).digest();
  const b = createHmac("sha256", "cc-cron").update(expected).digest();
  if (!timingSafeEqual(a, b)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const result = await dispatchPendingEmails({
    appOrigin: request.nextUrl.origin,
  });

  return NextResponse.json(result, { status: 200 });
}

export function GET() {
  return NextResponse.json({ error: "Method not allowed. Use POST." }, { status: 405 });
}
