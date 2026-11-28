import "server-only";

import { Resend } from "resend";

/**
 * Server-only Resend sender. Safe when unconfigured: callers check
 * isEmailConfigured() first and the dispatcher never claims rows while email
 * is off, so no notification attempt is ever consumed without a send.
 * The API key is read from the environment and never logged.
 */

export type SendResult = { ok: true } | { ok: false; error: string };

export function isEmailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
}

export async function sendNotificationEmail(options: {
  to: string;
  template: { subject: string; html: string; text: string };
  idempotencyKey: string;
}): Promise<SendResult> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) {
    return { ok: false, error: "Email is not configured." };
  }

  try {
    const resend = new Resend(apiKey);
    const { error } = await resend.emails.send(
      {
        from,
        to: options.to,
        subject: options.template.subject,
        html: options.template.html,
        text: options.template.text,
      },
      // Stable per notification; the same payload is sent on every retry.
      // Resend's dedupe makes double sends unlikely but exactly-once delivery
      // is NOT guaranteed — this is documented in the implementation report.
      { idempotencyKey: options.idempotencyKey },
    );
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  } catch (cause) {
    return { ok: false, error: cause instanceof Error ? cause.message : "Unknown email error." };
  }
}
