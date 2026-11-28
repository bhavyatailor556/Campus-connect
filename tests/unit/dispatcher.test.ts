import { beforeEach, describe, expect, it, vi } from "vitest";

// The dispatcher imports "server-only" (which throws outside React Server
// Components) and the admin client — both are mocked here so the dispatch
// logic itself is testable without any database or credentials.
vi.mock("server-only", () => ({}));

const rpcResults: Record<string, unknown> = {};
const adminRpc = vi.fn(async (fn: string, _args: Record<string, unknown>) => {
  // claim_pending_notifications returns the whole claimed batch; other
  // functions return nothing.
  return { data: rpcResults[fn] ?? null, error: null };
});
const profileSingle = vi.fn(async () => ({
  data: { email: "student@example.test" },
  error: null,
}));
const adminFrom = vi.fn(() => ({
  select: vi.fn().mockReturnThis(),
  eq: vi.fn().mockReturnThis(),
  single: profileSingle,
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    rpc: (...args: unknown[]) => (adminRpc as unknown as (...a: unknown[]) => unknown)(...args),
    from: (...args: unknown[]) => (adminFrom as unknown as (...a: unknown[]) => unknown)(...args),
  }),
}));

const sendMock = vi.fn(
  async (_options: { to: string; template: unknown; idempotencyKey: string }) =>
    ({ ok: true }) as { ok: boolean; error?: string },
);
vi.mock("@/lib/email/sender", () => ({
  isEmailConfigured: () => true,
  sendNotificationEmail: (...args: unknown[]) =>
    (sendMock as unknown as (...a: unknown[]) => unknown)(...args),
}));

import { dispatchPendingEmails } from "@/lib/email/dispatcher";

describe("dispatchPendingEmails", () => {
  beforeEach(() => {
    sendMock.mockClear();
    adminRpc.mockClear();
    adminFrom.mockClear();
    for (const key of Object.keys(rpcResults)) delete rpcResults[key];
  });

  it("claims a batch, sends each row and records success", async () => {
    rpcResults["claim_pending_notifications"] = [
      { id: 1, user_id: "u1", message: "Job approved", link: "/recruiter/jobs" },
      { id: 2, user_id: "u2", message: "Interview scheduled", link: "/student/interviews" },
    ];

    const result = await dispatchPendingEmails({ appOrigin: "https://app.test" });

    expect(result.configured).toBe(true);
    expect(result.claimed).toBe(2);
    expect(result.sent).toBe(2);
    expect(result.failed).toBe(0);
    expect(sendMock).toHaveBeenCalledTimes(2);
    // Stable idempotency key per notification.
    const firstOptions = sendMock.mock.calls[0]?.[0] as { idempotencyKey: string } | undefined;
    const secondOptions = sendMock.mock.calls[1]?.[0] as { idempotencyKey: string } | undefined;
    expect(firstOptions?.idempotencyKey).toBe("cc-notification-1");
    expect(secondOptions?.idempotencyKey).toBe("cc-notification-2");
    // Both sends recorded via record_email_result.
    const recordCalls = adminRpc.mock.calls.filter((c) => c[0] === "record_email_result");
    expect(recordCalls.length).toBe(2);
    expect(recordCalls.every((c) => c[1].p_sent === true)).toBe(true);
  });

  it("records a failed attempt when the send fails", async () => {
    sendMock.mockResolvedValueOnce({ ok: false as const, error: "SMTP down" });
    rpcResults["claim_pending_notifications"] = [
      { id: 7, user_id: "u1", message: "Status update", link: null },
    ];

    const result = await dispatchPendingEmails({});
    expect(result.sent).toBe(0);
    expect(result.failed).toBe(1);
    const recordCalls = adminRpc.mock.calls.filter((c) => c[0] === "record_email_result");
    expect(recordCalls.length).toBe(1);
    expect(recordCalls[0][1].p_sent).toBe(false);
  });

  it("does not claim anything when email is unconfigured (no attempt consumed)", async () => {
    const sender = await import("@/lib/email/sender");
    const original = sender.isEmailConfigured;
    // Simulate the unconfigured environment for this test only.
    const spy = vi.spyOn(sender, "isEmailConfigured").mockReturnValue(false);
    const result = await dispatchPendingEmails({});
    expect(result.configured).toBe(false);
    expect(result.claimed).toBe(0);
    expect(adminRpc).not.toHaveBeenCalled();
    spy.mockRestore();
    void original;
  });
});
