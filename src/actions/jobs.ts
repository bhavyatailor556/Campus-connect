"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { checkRole } from "@/lib/auth";
import { jobCriteriaSchema, jobFormSchema } from "@/lib/validation";
import { getRecruiterProfileData } from "@/lib/queries/profiles";
import { fieldErrorsFromZod, type FormResult } from "./types";

/**
 * Job posting: the company is resolved server-side from recruiter_profiles
 * (never client input). New jobs are forced to `pending` with
 * posted_by = auth.uid() by the jobs_guard trigger; edits that change content
 * of an approved/rejected job revert it to `pending` automatically. Closing
 * is the only recruiter-controlled status change.
 */

const jobPayloadSchema = z.object({
  content: jobFormSchema,
  criteria: jobCriteriaSchema,
});

function parseJobPayload(formData: FormData):
  | { ok: true; data: z.infer<typeof jobPayloadSchema> }
  | { ok: false; fieldErrors?: Record<string, string[]>; message: string } {
  let content: unknown;
  try {
    content = JSON.parse(String(formData.get("content") ?? "{}"));
  } catch {
    return { ok: false, message: "Invalid form data." };
  }
  let criteria: unknown;
  try {
    criteria = JSON.parse(String(formData.get("criteria") ?? "{}"));
  } catch {
    return { ok: false, message: "Invalid criteria data." };
  }
  const parsed = jobPayloadSchema.safeParse({ content, criteria });
  if (!parsed.success) {
    return {
      ok: false,
      fieldErrors: fieldErrorsFromZod(parsed.error),
      message: "Please fix the highlighted fields.",
    };
  }
  return { ok: true, data: parsed.data };
}

async function resolveCompanyId(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
): Promise<number | null> {
  const { company } = await getRecruiterProfileData(userId);
  return company?.id ?? null;
}

export async function createJobAction(
  _prev: FormResult | null,
  formData: FormData,
): Promise<FormResult> {
  const auth = await checkRole("recruiter");
  if (!auth.ok) return { ok: false, message: auth.message };

  const parsed = parseJobPayload(formData);
  if (!parsed.ok) {
    return { ok: false, message: parsed.message, fieldErrors: parsed.fieldErrors };
  }

  const supabase = await createClient();
  const companyId = await resolveCompanyId(supabase, auth.user.id);
  if (companyId === null) {
    return {
      ok: false,
      message: "Create your company profile first — jobs are always posted by a company.",
    };
  }

  const { data: job, error } = await supabase
    .from("jobs")
    .insert({
      company_id: companyId,
      posted_by: auth.user.id,
      title: parsed.data.content.title,
      job_type: parsed.data.content.jobType,
      description: parsed.data.content.description,
      location: parsed.data.content.location ?? null,
      salary_text: parsed.data.content.salaryText ?? null,
      min_cgpa: parsed.data.content.minCgpa ?? null,
      deadline: parsed.data.content.deadline ?? null,
      drive_id: parsed.data.content.driveId ?? null,
      // status is forced to 'pending' by the guard trigger.
    })
    .select("id")
    .single();
  if (error) return { ok: false, message: error.message };

  const criteriaError = await writeJobCriteria(supabase, job.id, parsed.data.criteria);
  if (criteriaError) return { ok: false, message: criteriaError };

  revalidatePath("/recruiter/jobs");
  return { ok: true, message: "Job submitted for approval (status: pending).", redirectTo: "/recruiter/jobs" };
}

export async function updateJobAction(
  _prev: FormResult | null,
  formData: FormData,
): Promise<FormResult> {
  const auth = await checkRole("recruiter");
  if (!auth.ok) return { ok: false, message: auth.message };

  const jobId = Number(formData.get("jobId"));
  if (!Number.isInteger(jobId) || jobId <= 0) return { ok: false, message: "Invalid job." };

  const parsed = parseJobPayload(formData);
  if (!parsed.ok) {
    return { ok: false, message: parsed.message, fieldErrors: parsed.fieldErrors };
  }

  const supabase = await createClient();
  const { data: job } = await supabase
    .from("jobs")
    .select("id, status, posted_by")
    .eq("id", jobId)
    .single();
  if (!job || job.posted_by !== auth.user.id) {
    return { ok: false, message: "Job not found (you can only edit your own jobs)." };
  }
  if (job.status === "closed") {
    return { ok: false, message: "Closed jobs cannot be edited." };
  }

  const { error } = await supabase
    .from("jobs")
    .update({
      title: parsed.data.content.title,
      job_type: parsed.data.content.jobType,
      description: parsed.data.content.description,
      location: parsed.data.content.location ?? null,
      salary_text: parsed.data.content.salaryText ?? null,
      min_cgpa: parsed.data.content.minCgpa ?? null,
      deadline: parsed.data.content.deadline ?? null,
      drive_id: parsed.data.content.driveId ?? null,
      // Editing an approved/rejected job returns it to 'pending' via trigger.
    })
    .eq("id", jobId);
  if (error) return { ok: false, message: error.message };

  const criteriaError = await writeJobCriteria(supabase, jobId, parsed.data.criteria);
  if (criteriaError) return { ok: false, message: criteriaError };

  revalidatePath("/recruiter/jobs");
  return { ok: true, message: "Job saved.", redirectTo: "/recruiter/jobs" };
}

/** Replace branch/skill criteria (owner-only; reverts approved jobs to pending). */
async function writeJobCriteria(
  supabase: Awaited<ReturnType<typeof createClient>>,
  jobId: number,
  criteria: z.infer<typeof jobCriteriaSchema>,
): Promise<string | null> {
  const { error: deleteBranches } = await supabase
    .from("job_branches")
    .delete()
    .eq("job_id", jobId);
  if (deleteBranches) return deleteBranches.message;

  const { error: deleteSkills } = await supabase.from("job_skills").delete().eq("job_id", jobId);
  if (deleteSkills) return deleteSkills.message;

  if (criteria.branchIds.length > 0) {
    const { error } = await supabase
      .from("job_branches")
      .insert(criteria.branchIds.map((branchId) => ({ job_id: jobId, branch_id: branchId })));
    if (error) return error.message;
  }

  const names = criteria.skills.map((skill) => skill.name);
  if (names.length > 0) {
    const { data: skills, error: findError } = await supabase.rpc("find_or_create_skills", {
      p_names: names,
    });
    if (findError) return findError.message;

    const byName = new Map((skills ?? []).map((row) => [row.name.toLowerCase(), row.skill_id]));
    const rows: { job_id: number; skill_id: number; is_required: boolean }[] = [];
    for (const skill of criteria.skills) {
      const skillId = byName.get(skill.name.toLowerCase());
      if (skillId !== undefined) {
        rows.push({ job_id: jobId, skill_id: skillId, is_required: skill.isRequired });
      }
    }
    if (rows.length > 0) {
      const { error } = await supabase.from("job_skills").insert(rows);
      if (error) return error.message;
    }
  }
  return null;
}

/** Recruiter-controlled close. Reopening is not allowed in v1. */
export async function closeJobAction(formData: FormData): Promise<FormResult> {
  const auth = await checkRole("recruiter");
  if (!auth.ok) return { ok: false, message: auth.message };

  const jobId = Number(formData.get("jobId"));
  if (!Number.isInteger(jobId) || jobId <= 0) return { ok: false, message: "Invalid job." };

  const supabase = await createClient();
  const { data: job } = await supabase
    .from("jobs")
    .select("id, status, posted_by")
    .eq("id", jobId)
    .single();
  if (!job || job.posted_by !== auth.user.id) {
    return { ok: false, message: "Job not found (you can only close your own jobs)." };
  }
  if (job.status === "closed") return { ok: false, message: "Job is already closed." };

  const { error } = await supabase.from("jobs").update({ status: "closed" }).eq("id", jobId);
  if (error) return { ok: false, message: error.message };

  revalidatePath("/recruiter/jobs");
  return { ok: true, message: "Job closed. Applications stop immediately." };
}
