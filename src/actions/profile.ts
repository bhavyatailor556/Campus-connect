"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { checkRole } from "@/lib/auth";
import { emptyToUndefined, skillNamesSchema, studentProfileSchema, recruiterProfileSchema } from "@/lib/validation";
import { getStudentSkills } from "@/lib/queries/profiles";
import { fieldErrorsFromZod, type FormResult } from "./types";

/**
 * Profile Server Actions. Every action verifies the role itself (checkRole)
 * — the proxy never authorizes — and validates input with Zod. RLS remains
 * the final layer: users can only write their own rows.
 */

const studentProfileFormSchema = z.object({
  ...studentProfileSchema.shape,
  fullName: z.string().trim().min(2, "Full name is required.").max(80, "Full name is too long."),
  emailOptIn: z.preprocess(emptyToUndefined, z.coerce.boolean().optional()),
});

export async function updateStudentProfileAction(
  _prev: FormResult | null,
  formData: FormData,
): Promise<FormResult> {
  const auth = await checkRole("student");
  if (!auth.ok) return { ok: false, message: auth.message };

  const parsed = studentProfileFormSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return {
      ok: false,
      message: "Please fix the highlighted fields.",
      fieldErrors: fieldErrorsFromZod(parsed.error),
    };
  }
  const { fullName, emailOptIn, rollNo, branchId, cgpa, graduationYear, tenthPct, twelfthPct, phone } =
    parsed.data;

  const supabase = await createClient();
  const { error: profilesError } = await supabase
    .from("profiles")
    .update({ full_name: fullName, email_opt_in: emailOptIn ?? false })
    .eq("id", auth.user.id);
  if (profilesError) return { ok: false, message: profilesError.message };

  const { error } = await supabase.from("student_profiles").update({
    roll_no: rollNo ?? null,
    branch_id: branchId ?? null,
    cgpa: cgpa ?? null,
    graduation_year: graduationYear ?? null,
    tenth_pct: tenthPct ?? null,
    twelfth_pct: twelfthPct ?? null,
    phone: phone ?? null,
  }).eq("user_id", auth.user.id);
  if (error) return { ok: false, message: error.message };

  return { ok: true, message: "Profile saved." };
}

const recruiterProfileFormSchema = z.object({
  ...recruiterProfileSchema.shape,
  fullName: z.string().trim().min(2, "Full name is required.").max(80, "Full name is too long."),
  emailOptIn: z.preprocess(emptyToUndefined, z.coerce.boolean().optional()),
});

export async function updateRecruiterProfileAction(
  _prev: FormResult | null,
  formData: FormData,
): Promise<FormResult> {
  const auth = await checkRole("recruiter");
  if (!auth.ok) return { ok: false, message: auth.message };

  const parsed = recruiterProfileFormSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return {
      ok: false,
      message: "Please fix the highlighted fields.",
      fieldErrors: fieldErrorsFromZod(parsed.error),
    };
  }
  const { fullName, emailOptIn, designation, phone } = parsed.data;

  const supabase = await createClient();
  const { error: profilesError } = await supabase
    .from("profiles")
    .update({ full_name: fullName, email_opt_in: emailOptIn ?? false })
    .eq("id", auth.user.id);
  if (profilesError) return { ok: false, message: profilesError.message };

  const { error } = await supabase
    .from("recruiter_profiles")
    .update({ designation: designation ?? null, phone: phone ?? null })
    .eq("user_id", auth.user.id);
  if (error) return { ok: false, message: error.message };

  return { ok: true, message: "Profile saved." };
}

/**
 * Replace the student's skill set: find-or-create each submitted name, then
 * diff against the current rows (insert additions, delete removals) — all
 * under the caller's own-row RLS.
 */
export async function updateSkillsAction(
  _prev: FormResult | null,
  formData: FormData,
): Promise<FormResult> {
  const auth = await checkRole("student");
  if (!auth.ok) return { ok: false, message: auth.message };

  let names: string[] = [];
  const raw = formData.get("names");
  if (typeof raw === "string" && raw.trim() !== "") {
    try {
      names = JSON.parse(raw) as string[];
    } catch {
      return { ok: false, message: "Invalid skill data." };
    }
  }
  const parsed = skillNamesSchema.safeParse({ names });
  if (!parsed.success) {
    return {
      ok: false,
      message: "Please fix the highlighted fields.",
      fieldErrors: fieldErrorsFromZod(parsed.error),
    };
  }

  const supabase = await createClient();
  const { data: found, error: rpcError } = await supabase.rpc("find_or_create_skills", {
    p_names: parsed.data.names,
  });
  if (rpcError) return { ok: false, message: rpcError.message };
  const targetIds = new Set((found ?? []).map((row) => row.skill_id));

  const current = await getStudentSkills(auth.user.id);
  const currentIds = new Set(current.map((s) => s.skillId));

  const toAdd = [...targetIds].filter((id) => !currentIds.has(id));
  const toRemove = current.filter((s) => !targetIds.has(s.skillId)).map((s) => s.skillId);

  if (toAdd.length > 0) {
    const { error } = await supabase
      .from("student_skills")
      .insert(toAdd.map((skillId) => ({ student_id: auth.user.id, skill_id: skillId })));
    if (error) return { ok: false, message: error.message };
  }
  if (toRemove.length > 0) {
    const { error } = await supabase
      .from("student_skills")
      .delete()
      .eq("student_id", auth.user.id)
      .in("skill_id", toRemove);
    if (error) return { ok: false, message: error.message };
  }

  return { ok: true, message: "Skills updated." };
}
