/**
 * Email templates built from notification rows (pure functions — unit-tested
 * without any network access). The subject uses the notification message;
 * the body keeps the CampusConnect wordmark and an in-app link.
 */

export type EmailTemplate = {
  subject: string;
  html: string;
  text: string;
};

export type NotificationEmailInput = {
  id: number;
  message: string;
  link: string | null;
};

const WRAPPER_STYLE =
  "font-family:Arial,Helvetica,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#1c1917;";
const BUTTON_STYLE =
  "display:inline-block;background:#0b3d91;color:#ffffff;padding:10px 18px;border-radius:6px;text-decoration:none;font-size:14px;";

export function buildNotificationEmail(
  notification: NotificationEmailInput,
  appOrigin: string,
): EmailTemplate {
  const url = `${appOrigin}${notification.link ?? "/"}`;
  const subject = `CampusConnect: ${notification.message}`.slice(0, 150);

  const html = `
<div style="${WRAPPER_STYLE}">
  <p style="margin:0 0 16px;font-size:18px;font-weight:bold;color:#0b3d91;">CampusConnect</p>
  <p style="margin:0 0 8px;font-size:15px;">${escapeHtml(notification.message)}</p>
  <p style="margin:16px 0;">
    <a href="${escapeHtml(url)}" style="${BUTTON_STYLE}">Open CampusConnect</a>
  </p>
  <p style="margin:0;font-size:12px;color:#78716c;">
    You receive this because of activity on your CampusConnect account
    (notification #${notification.id}). Manage email preferences in your profile.
  </p>
</div>`.trim();

  const text = [
    "CampusConnect",
    "",
    notification.message,
    "",
    `Open: ${url}`,
    "",
    `Notification #${notification.id} — manage email preferences in your profile.`,
  ].join("\n");

  return { subject, html, text };
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
