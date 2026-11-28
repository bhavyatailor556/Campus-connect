/*
 * Shared application types and value lists.
 *
 * These mirror the CHECK constraints in supabase/migrations/0001_tables.sql.
 * If a value list changes, change it in BOTH places (a new migration for the
 * database, this file for the app) and record it in the handoff.
 */

export const ROLES = ["student", "recruiter", "admin"] as const;
export type Role = (typeof ROLES)[number];

export const JOB_STATUSES = ["pending", "approved", "rejected", "closed"] as const;
export type JobStatus = (typeof JOB_STATUSES)[number];

export const JOB_TYPES = ["full_time", "internship"] as const;
export type JobType = (typeof JOB_TYPES)[number];

export const APPLICATION_STATUSES = [
  "applied",
  "shortlisted",
  "interview_scheduled",
  "selected",
  "rejected",
] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export const INTERVIEW_MODES = ["online", "in_person"] as const;
export type InterviewMode = (typeof INTERVIEW_MODES)[number];

export const INTERVIEW_STATUSES = ["scheduled", "cancelled", "completed"] as const;
export type InterviewStatus = (typeof INTERVIEW_STATUSES)[number];

export const ANNOUNCEMENT_AUDIENCES = ["all", "students", "recruiters"] as const;
export type AnnouncementAudience = (typeof ANNOUNCEMENT_AUDIENCES)[number];

export const EMAIL_STATUSES = ["pending", "sent", "failed", "skipped"] as const;
export type EmailStatus = (typeof EMAIL_STATUSES)[number];

/** Terminal application statuses — no transition may leave them. */
export const TERMINAL_APPLICATION_STATUSES: readonly ApplicationStatus[] = [
  "selected",
  "rejected",
] as const;

/**
 * Stable error codes raised by the checked database functions
 * (supabase/migrations/0003_functions.sql and 0004_notifications.sql).
 * Server Actions should surface these codes to the UI unchanged.
 */
export const RPC_ERROR_CODES = {
  NOT_ELIGIBLE: "CC001",
  ALREADY_APPLIED: "CC002",
  NOT_SIGNED_IN: "CC003",
  ACCOUNT_DISABLED: "CC004",
  ROLE_NOT_ALLOWED: "CC005",
  NOT_FOUND: "CC006",
  RESUME_INVALID: "CC007",
  NOT_JOB_OWNER: "CC010",
  NOT_ALLOWED_AT_STAGE: "CC011",
  TIME_NOT_VALID: "CC012",
  INVALID_INPUT: "CC013",
} as const;

/** The stable CC-prefixed codes as raised by the database functions. */
export type RpcErrorCode = (typeof RPC_ERROR_CODES)[keyof typeof RPC_ERROR_CODES];

export const RPC_ERROR_MESSAGES: Record<RpcErrorCode, string> = {
  CC001: "You are not eligible for this job.",
  CC002: "You have already applied to this job.",
  CC003: "You must be signed in to do that.",
  CC004: "Your account is disabled.",
  CC005: "Your role is not allowed to do that.",
  CC006: "That record does not exist.",
  CC007: "That resume does not belong to you or is not active.",
  CC010: "You can only manage your own jobs.",
  CC011: "That action is not allowed at this stage.",
  CC012: "That time is not valid.",
  CC013: "That input is not valid.",
};

/** Current user as verified by src/lib/auth.ts (claims + profiles row). */
export type AuthUser = {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  isActive: boolean;
  emailOptIn: boolean;
};

/**
 * Result of the non-throwing guard used by Server Actions and Route Handlers.
 * Never redirects; callers decide how to surface the failure.
 */
export type CheckRoleResult =
  | { ok: true; user: AuthUser }
  | { ok: false; code: RpcErrorCode; message: string };

/** The dashboard route for a role. Unknown roles have no dashboard. */
export function getDashboardPath(role: Role): string {
  switch (role) {
    case "student":
      return "/student/dashboard";
    case "recruiter":
      return "/recruiter/dashboard";
    case "admin":
      return "/admin/dashboard";
  }
}
