import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { isEmailConfigured, sendNotificationEmail } from "./sender";
import { buildNotificationEmail } from "./templates";

/**
 * Email dispatcher (server-only, admin client = service_role).
 *
 * Flow per approved design (M1/M2 decisions):
 *   1. claim_pending_notifications (atomic lease, FOR UPDATE SKIP LOCKED;
 *      expired leases recover safely — concurrent workers never share a row)
 *   2. send via Resend with the stable idempotency key `cc-notification-<id>`
 *   3. record_email_result: 'sent', or attempt++ with terminal 'failed' at 3
 *
 * Rows are claimed ONLY while email is configured, so no attempt is consumed
 * when Resend is absent.
 */
export type DispatchResult = {
  configured: boolean;
  claimed: number;
  sent: number;
  failed: number;
  errors: string[];
};

export async function dispatchPendingEmails(options?: {
  leaseMinutes?: number;
  batchLimit?: number;
  appOrigin?: string;
}): Promise<DispatchResult> {
  const result: DispatchResult = {
    configured: isEmailConfigured(),
    claimed: 0,
    sent: 0,
    failed: 0,
    errors: [],
  };
  if (!result.configured) {
    return result; // nothing claimed, no attempts consumed
  }

  const admin = createAdminClient();
  const { data: claimed, error: claimError } = await admin.rpc("claim_pending_notifications", {
    p_lease_minutes: options?.leaseMinutes ?? 10,
    p_batch_limit: options?.batchLimit ?? 25,
  });
  if (claimError) {
    result.errors.push(claimError.message);
    return result;
  }
  result.claimed = claimed?.length ?? 0;

  const appOrigin = options?.appOrigin ?? "http://localhost:3000";

  for (const row of claimed ?? []) {
    const notificationId = row.id;
    try {
      const { data: profile } = await admin
        .from("profiles")
        .select("email")
        .eq("id", row.user_id)
        .single();

      if (!profile?.email) {
        const { error } = await admin.rpc("record_email_result", {
          p_notification_id: notificationId,
          p_sent: false,
        });
        if (error) result.errors.push(error.message);
        result.failed += 1;
        continue;
      }

      const send = await sendNotificationEmail({
        to: profile.email,
        template: buildNotificationEmail(
          { id: row.id, message: row.message, link: row.link },
          appOrigin,
        ),
        idempotencyKey: `cc-notification-${row.id}`,
      });

      const { error: recordError } = await admin.rpc("record_email_result", {
        p_notification_id: notificationId,
        p_sent: send.ok,
      });
      if (recordError) result.errors.push(recordError.message);

      if (send.ok) {
        result.sent += 1;
      } else {
        result.failed += 1;
        result.errors.push(send.error);
      }
    } catch (cause) {
      // Unexpected failure on one row: record a failed attempt and continue.
      try {
        await admin.rpc("record_email_result", {
          p_notification_id: notificationId,
          p_sent: false,
        });
      } catch {
        // The lease expires on its own; the row returns to the queue.
      }
      result.failed += 1;
      result.errors.push(cause instanceof Error ? cause.message : "Unknown dispatch error.");
    }
  }

  return result;
}
