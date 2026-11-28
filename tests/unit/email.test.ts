import { describe, expect, it } from "vitest";
import { buildNotificationEmail } from "@/lib/email/templates";

describe("email templates", () => {
  const base = { id: 42, message: 'Your job "Backend" was approved', link: "/recruiter/jobs" };

  it("builds a subject from the message", () => {
    const email = buildNotificationEmail(base, "https://app.example");
    expect(email.subject).toBe('CampusConnect: Your job "Backend" was approved');
  });

  it("escapes HTML in messages and links", () => {
    const email = buildNotificationEmail(
      { id: 1, message: "<script>alert(1)</script>", link: "/x?a=1&b=2" },
      "https://app.example",
    );
    expect(email.html).not.toContain("<script>");
    expect(email.html).toContain("&lt;script&gt;");
    expect(email.html).toContain("/x?a=1&amp;b=2");
  });

  it("includes the app-origin link in html and text", () => {
    const email = buildNotificationEmail(base, "https://app.example");
    expect(email.html).toContain('href="https://app.example/recruiter/jobs"');
    expect(email.text).toContain("Open: https://app.example/recruiter/jobs");
    expect(email.text).toContain(base.message);
  });

  it("falls back to / when the notification has no link", () => {
    const email = buildNotificationEmail({ id: 2, message: "Hello", link: null }, "https://app.example");
    expect(email.html).toContain('href="https://app.example/"');
  });

  it("mentions the notification id for traceability", () => {
    const email = buildNotificationEmail(base, "https://app.example");
    expect(email.html).toContain("#42");
  });

  it("truncates very long subjects to a sane length", () => {
    const email = buildNotificationEmail(
      { id: 3, message: "x".repeat(300), link: null },
      "https://app.example",
    );
    expect(email.subject.length).toBeLessThanOrEqual(150);
  });
});
