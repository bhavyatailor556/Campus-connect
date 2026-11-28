import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  MAX_FAILED_SIGNINS,
  SIGNIN_LOCKOUT_MS,
  clearSigninFailures,
  recordSigninFailure,
  resetSigninLockoutForTests,
  signinLockRemainingMinutes,
} from "@/actions/signin-lockout";

describe("flat sign-in lockout", () => {
  beforeEach(() => {
    resetSigninLockoutForTests();
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-29T10:00:00Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const fail = (email: string, times = 1) => {
    for (let i = 0; i < times; i += 1) recordSigninFailure(email);
  };

  it("does not lock before the failure threshold", () => {
    fail("a@example.com", MAX_FAILED_SIGNINS - 1);
    expect(signinLockRemainingMinutes("a@example.com")).toBe(null);
  });

  it("locks for 30 minutes at the failure threshold (6 wrong tries)", () => {
    fail("a@example.com", MAX_FAILED_SIGNINS);
    expect(signinLockRemainingMinutes("a@example.com")).toBe(30);
  });

  it("recounts from zero after a successful sign-in clears the counter", () => {
    fail("a@example.com", MAX_FAILED_SIGNINS - 1);
    clearSigninFailures("a@example.com");
    fail("a@example.com", MAX_FAILED_SIGNINS - 1);
    expect(signinLockRemainingMinutes("a@example.com")).toBe(null);
  });

  it("unlocks after the 30-minute lockout expires", () => {
    fail("a@example.com", MAX_FAILED_SIGNINS);
    vi.setSystemTime(new Date(Date.now() + SIGNIN_LOCKOUT_MS + 1));
    expect(signinLockRemainingMinutes("a@example.com")).toBe(null);
  });

  it("is per-email: failures on one account never lock another", () => {
    fail("a@example.com", MAX_FAILED_SIGNINS);
    expect(signinLockRemainingMinutes("b@example.com")).toBe(null);
  });

  it("treats emails case-insensitively and ignores surrounding spaces", () => {
    fail("  Student@Test.Example.COM  ", 1);
    expect(signinLockRemainingMinutes("student@test.example.com")).toBe(null);
    fail("STUDENT@test.example.com", MAX_FAILED_SIGNINS - 1);
    expect(signinLockRemainingMinutes("student@test.example.com")).toBe(30);
  });

  it("clears the lock when time expires and a new cycle starts fresh", () => {
    fail("a@example.com", MAX_FAILED_SIGNINS);
    vi.setSystemTime(new Date(Date.now() + SIGNIN_LOCKOUT_MS + 1));
    fail("a@example.com", MAX_FAILED_SIGNINS - 1);
    expect(signinLockRemainingMinutes("a@example.com")).toBe(null);
    fail("a@example.com");
    expect(signinLockRemainingMinutes("a@example.com")).toBe(30);
  });
});
