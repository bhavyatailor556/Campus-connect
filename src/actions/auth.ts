"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { loginSchema, registerSchema } from "@/lib/validation";
import { getDashboardPath, type Role } from "@/types/app";
import {
  clearSigninFailures,
  recordSigninFailure,
  signinLockRemainingMinutes,
} from "./signin-lockout";
import { fieldErrorsFromZod, type FormResult } from "./types";

/**
 * Authentication Server Actions. They validate with Zod, use the server
 * client (cookie session) and return structured FormResults. The proxy and
 * RLS stay the other layers of defense; these actions never trust client
 * input (roles, branch) — the sign-up trigger re-checks everything.
 */

function friendlyAuthError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login credentials")) return "Invalid email or password.";
  if (m.includes("email not confirmed")) return "Please confirm your email address first (check your inbox).";
  if (m.includes("already registered")) return "An account with this email already exists. Try signing in instead.";
  if (m.includes("rate limit")) return "Too many attempts. Please wait a moment and try again.";
  if (m.includes("signup requires a valid password")) return "Please choose a stronger password.";
  return message; // surface Supabase's message otherwise (no secrets involved)
}

export async function signUpAction(
  _prev: FormResult | null,
  formData: FormData,
): Promise<FormResult> {
  const parsed = registerSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return {
      ok: false,
      message: "Please fix the highlighted fields.",
      fieldErrors: fieldErrorsFromZod(parsed.error),
    };
  }

  const { email, password, fullName, role, branchId, divisionId } = parsed.data;
  const supabase = await createClient();
  const origin = (await headers()).get("origin") ?? "http://localhost:3000";

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      // Consumed by the handle_new_user trigger (student/recruiter only,
      // optional branch for students). Admin is never accepted here.
      data: {
        role,
        full_name: fullName,
        ...(branchId !== undefined ? { branch_id: branchId } : {}),
        ...(divisionId !== undefined ? { division_id: divisionId } : {}),
      },
      emailRedirectTo: `${origin}/auth/confirm`,
    },
  });

  if (error) {
    return { ok: false, message: friendlyAuthError(error.message) };
  }

  // When the project has email confirmation DISABLED, signUp returns a live
  // session: the user is signed in right now — route them straight to their
  // dashboard with no email step anywhere (owner decision, 2026-11-29).
  if (data.session) {
    const userId = data.user?.id;
    if (userId) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("role, is_active")
        .eq("id", userId)
        .single();
      if (profile?.is_active) {
        redirect(getDashboardPath(profile.role as Role));
      }
    }
  }

  // Project still has email confirmation enabled: ask them to confirm first.
  return {
    ok: true,
    redirectTo: "/login?registered=1",
    message: "Account created. Check your email to confirm your address before signing in.",
  };
}

export async function signInAction(
  _prev: FormResult | null,
  formData: FormData,
): Promise<FormResult> {
  const parsed = loginSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return {
      ok: false,
      message: "Please fix the highlighted fields.",
      fieldErrors: fieldErrorsFromZod(parsed.error),
    };
  }

  const supabase = await createClient();

  const lockRemainingMin = signinLockRemainingMinutes(parsed.data.email);
  if (lockRemainingMin !== null) {
    return {
      ok: false,
      message: `Too many failed attempts. This email is locked for about ${lockRemainingMin} more minute(s).`,
    };
  }

  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    // Only wrong-password attempts count toward the flat lockout.
    if (error.message.toLowerCase().includes("invalid login credentials")) {
      recordSigninFailure(parsed.data.email);
    }
    return { ok: false, message: friendlyAuthError(error.message) };
  }
  clearSigninFailures(parsed.data.email);

  // The dashboard target always comes from the database role, never from
  // client input. Disabled accounts are rejected here as well as by the proxy.
  const userId = data.user?.id;
  if (!userId) {
    return { ok: false, message: "Sign-in did not return a user. Please try again." };
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role, is_active")
    .eq("id", userId)
    .single();

  if (profileError) {
    console.error("[signInAction] Profile lookup failed:", {
      code: profileError.code,
      message: profileError.message,
      details: profileError.details,
    });
    return {
      ok: false,
      message: "Unable to load your account profile. Please try again.",
    };
  }

  if (!profile) {
    return {
      ok: false,
      message: "Account setup is incomplete. Please contact the placement cell.",
    };
  }
  if (!profile.is_active) {
    return { ok: false, message: "Your account is disabled. Please contact the placement cell." };
  }

  redirect(getDashboardPath(profile.role as Role));
}

export async function signOutAction(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
