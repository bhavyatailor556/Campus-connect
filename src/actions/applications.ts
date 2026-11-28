"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { checkRole } from "@/lib/auth";
import { fieldErrorsFromZod, type FormResult } from "./types";
import { describeRpcError } from "./rpc-errors";

const applySchema = z.object({
  jobId: z.coerce.number().int().positive("Invalid job."),
  resumeId: z.coerce.number().int().positive("Choose a resume."),
});

/**
 * Applies to a job through the checked database function apply_to_job —
 * the ONLY write path for applications (no client insert exists). The
 * function rechecks eligibility, resume ownership and duplicates.
 */
export async function applyToJobAction(
  _prev: FormResult | null,
  formData: FormData,
): Promise<FormResult> {
  const auth = await checkRole("student");
  if (!auth.ok) return { ok: false, message: auth.message };

  const parsed = applySchema.safeParse({
    jobId: formData.get("jobId"),
    resumeId: formData.get("resumeId"),
  });
  if (!parsed.success) {
    return {
      ok: false,
      message: "Please fix the highlighted fields.",
      fieldErrors: fieldErrorsFromZod(parsed.error),
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("apply_to_job", {
    p_job_id: parsed.data.jobId,
    p_resume_id: parsed.data.resumeId,
  });
  if (error) return { ok: false, message: describeRpcError(error) };

  revalidatePath("/student/applications");
  revalidatePath(`/student/jobs/${parsed.data.jobId}`);
  revalidatePath("/student/dashboard");
  return {
    ok: true,
    message: `Application submitted (#${data}). Track it under My applications.`,
  };
}
