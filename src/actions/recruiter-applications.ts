"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { checkRole } from "@/lib/auth";
import { scheduleInterviewSchema } from "@/lib/validation";
import { APPLICATION_STATUSES } from "@/types/app";
import { describeRpcError } from "./rpc-errors";
import { type FormResult } from "./types";

/**
 * Application status and interview mutations — all through the checked
 * database functions (the only write path). The caller is re-verified as an
 * active recruiter and the functions re-check job ownership themselves.
 */

const statusSchema = z.object({
  applicationId: z.coerce.number().int().positive(),
  status: z.enum(APPLICATION_STATUSES),
});

export async function updateApplicationStatusAction(formData: FormData): Promise<FormResult> {
  const auth = await checkRole("recruiter");
  if (!auth.ok) return { ok: false, message: auth.message };

  const parsed = statusSchema.safeParse({
    applicationId: formData.get("applicationId"),
    status: formData.get("status"),
  });
  if (!parsed.success) return { ok: false, message: "Invalid status change." };

  const supabase = await createClient();
  const { error } = await supabase.rpc("update_application_status", {
    p_application_id: parsed.data.applicationId,
    p_status: parsed.data.status,
  });
  if (error) return { ok: false, message: describeRpcError(error) };

  revalidatePath("/recruiter/jobs");
  revalidatePath("/recruiter/applications");
  return { ok: true, message: `Application moved to ${parsed.data.status.replaceAll("_", " ")}.` };
}

const scheduleSchema = scheduleInterviewSchema;

export async function scheduleInterviewAction(formData: FormData): Promise<FormResult> {
  const auth = await checkRole("recruiter");
  if (!auth.ok) return { ok: false, message: auth.message };

  const parsed = scheduleSchema.safeParse({
    applicationId: formData.get("applicationId"),
    scheduledAt: formData.get("scheduledAt"),
    mode: formData.get("mode"),
    locationOrLink: formData.get("locationOrLink"),
    notes: formData.get("notes"),
  });
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  // datetime-local strings are parsed against the server clock; store UTC.
  const when = new Date(parsed.data.scheduledAt);
  if (Number.isNaN(when.getTime())) return { ok: false, message: "Enter a valid date and time." };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("schedule_interview", {
    p_application_id: parsed.data.applicationId,
    p_scheduled_at: when.toISOString(),
    p_mode: parsed.data.mode,
    p_location_or_link: parsed.data.locationOrLink ?? null,
    p_notes: parsed.data.notes ?? null,
  });
  if (error) return { ok: false, message: describeRpcError(error) };

  revalidatePath("/recruiter/applications");
  revalidatePath(`/recruiter/applications/${parsed.data.applicationId}/interview`);
  return { ok: true, message: `Interview scheduled (#${data}). The student was notified.` };
}

export async function cancelInterviewAction(formData: FormData): Promise<FormResult> {
  const auth = await checkRole("recruiter");
  if (!auth.ok) return { ok: false, message: auth.message };

  const interviewId = Number(formData.get("interviewId"));
  if (!Number.isInteger(interviewId) || interviewId <= 0) {
    return { ok: false, message: "Invalid interview." };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("cancel_interview", { p_interview_id: interviewId });
  if (error) return { ok: false, message: describeRpcError(error) };

  revalidatePath("/recruiter/applications");
  return { ok: true, message: "Interview cancelled. The application is back to shortlisted." };
}

export async function completeInterviewAction(formData: FormData): Promise<FormResult> {
  const auth = await checkRole("recruiter");
  if (!auth.ok) return { ok: false, message: auth.message };

  const interviewId = Number(formData.get("interviewId"));
  if (!Number.isInteger(interviewId) || interviewId <= 0) {
    return { ok: false, message: "Invalid interview." };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("complete_interview", { p_interview_id: interviewId });
  if (error) return { ok: false, message: describeRpcError(error) };

  revalidatePath("/recruiter/applications");
  return { ok: true, message: "Interview marked completed. You can now select or reject." };
}

/**
 * Short-lived signed URL for an applicant's resume. The resume row is only
 * selectable (RLS) when the student submitted it for one of this recruiter's
 * own jobs; the Storage policy re-checks ownership when the URL is created.
 */
export async function getApplicantResumeUrlAction(formData: FormData): Promise<FormResult> {
  const auth = await checkRole("recruiter");
  if (!auth.ok) return { ok: false, message: auth.message };

  const applicationId = Number(formData.get("applicationId"));
  if (!Number.isInteger(applicationId) || applicationId <= 0) {
    return { ok: false, message: "Invalid application." };
  }

  const supabase = await createClient();
  const { data: application } = await supabase
    .from("applications")
    .select("id, resume_id")
    .eq("id", applicationId)
    .single();
  if (!application?.resume_id) {
    return { ok: false, message: "No resume was submitted for this application." };
  }

  const { data: resume } = await supabase
    .from("resumes")
    .select("storage_path")
    .eq("id", application.resume_id)
    .single();
  if (!resume) return { ok: false, message: "Resume not found." };

  const { data, error } = await supabase.storage
    .from("resumes")
    .createSignedUrl(resume.storage_path, 60);
  if (error || !data) return { ok: false, message: "Could not create a view link." };

  return { ok: true, redirectTo: data.signedUrl };
}
