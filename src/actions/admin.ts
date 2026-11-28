"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { checkRole } from "@/lib/auth";
import { announcementSchema, driveSchema, resourceSchema } from "@/lib/validation";
import { describeRpcError } from "./rpc-errors";
import { fieldErrorsFromZod, type FormResult } from "./types";

/**
 * Admin mutations. Job review touches only status + review_note (column
 * grants + the guard trigger reject content edits by admins). User
 * enable/disable goes through admin_set_user_active. Content tables
 * (drives, announcements, resources) support create/update — the approved
 * schema grants no DELETE for them, which the UI reflects honestly.
 */

// ------------------------------------------------------------------ jobs --
export async function reviewJobAction(formData: FormData): Promise<FormResult> {
  const auth = await checkRole("admin");
  if (!auth.ok) return { ok: false, message: auth.message };

  const jobId = Number(formData.get("jobId"));
  const decision = String(formData.get("decision") ?? "");
  const note = String(formData.get("reviewNote") ?? "").trim();
  if (!Number.isInteger(jobId) || jobId <= 0) return { ok: false, message: "Invalid job." };
  if (decision !== "approved" && decision !== "rejected" && decision !== "pending") {
    return { ok: false, message: "Invalid decision." };
  }
  if (note.length > 500) return { ok: false, message: "Review note is too long." };

  const supabase = await createClient();
  const { data: job } = await supabase
    .from("jobs")
    .select("id, status")
    .eq("id", jobId)
    .single();
  if (!job) return { ok: false, message: "Job not found." };

  const { error } = await supabase
    .from("jobs")
    .update({ status: decision, review_note: note || null })
    .eq("id", jobId);
  if (error) return { ok: false, message: error.message };

  revalidatePath("/admin/jobs");
  revalidatePath("/recruiter/jobs");
  return { ok: true, message: `Job marked ${decision}. The recruiter was notified.` };
}

// ----------------------------------------------------------------- users --
export async function setUserActiveAction(formData: FormData): Promise<FormResult> {
  const auth = await checkRole("admin");
  if (!auth.ok) return { ok: false, message: auth.message };

  const userId = String(formData.get("userId") ?? "");
  const isActive = formData.get("isActive") === "true";
  if (!/^[0-9a-f-]{36}$/i.test(userId)) return { ok: false, message: "Invalid user." };

  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_set_user_active", {
    p_user_id: userId,
    p_is_active: isActive,
  });
  if (error) return { ok: false, message: describeRpcError(error) };

  revalidatePath("/admin/users");
  return {
    ok: true,
    message: isActive ? "Account enabled." : "Account disabled. All access is revoked immediately.",
  };
}

// ----------------------------------------------------------- content CRUD --
const driveUpdateSchema = driveSchema;
const announcementUpdateSchema = announcementSchema;
const resourceUpdateSchema = resourceSchema;

export async function createDriveAction(
  _prev: FormResult | null,
  formData: FormData,
): Promise<FormResult> {
  const auth = await checkRole("admin");
  if (!auth.ok) return { ok: false, message: auth.message };

  const parsed = driveUpdateSchema.safeParse({
    title: formData.get("title"),
    driveDate: formData.get("driveDate"),
    venue: formData.get("venue"),
    description: formData.get("description"),
  });
  if (!parsed.success) {
    return { ok: false, message: "Please fix the highlighted fields.", fieldErrors: fieldErrorsFromZod(parsed.error) };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("placement_drives").insert({
    title: parsed.data.title,
    drive_date: parsed.data.driveDate ?? null,
    venue: parsed.data.venue ?? null,
    description: parsed.data.description ?? null,
    created_by: auth.user.id,
  });
  if (error) return { ok: false, message: error.message };

  revalidatePath("/admin/drives");
  revalidatePath("/student/dashboard");
  return { ok: true, message: "Drive published." };
}

export async function updateDriveAction(formData: FormData): Promise<FormResult> {
  const auth = await checkRole("admin");
  if (!auth.ok) return { ok: false, message: auth.message };

  const driveId = Number(formData.get("driveId"));
  if (!Number.isInteger(driveId) || driveId <= 0) return { ok: false, message: "Invalid drive." };

  const parsed = driveUpdateSchema.safeParse({
    title: formData.get("title"),
    driveDate: formData.get("driveDate"),
    venue: formData.get("venue"),
    description: formData.get("description"),
  });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Invalid input." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("placement_drives")
    .update({
      title: parsed.data.title,
      drive_date: parsed.data.driveDate ?? null,
      venue: parsed.data.venue ?? null,
      description: parsed.data.description ?? null,
    })
    .eq("id", driveId);
  if (error) return { ok: false, message: error.message };

  revalidatePath("/admin/drives");
  revalidatePath("/student/dashboard");
  return { ok: true, message: "Drive updated." };
}

export async function createAnnouncementAction(
  _prev: FormResult | null,
  formData: FormData,
): Promise<FormResult> {
  const auth = await checkRole("admin");
  if (!auth.ok) return { ok: false, message: auth.message };

  const parsed = announcementUpdateSchema.safeParse({
    title: formData.get("title"),
    body: formData.get("body"),
    audience: formData.get("audience"),
  });
  if (!parsed.success) {
    return { ok: false, message: "Please fix the highlighted fields.", fieldErrors: fieldErrorsFromZod(parsed.error) };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("announcements").insert({
    title: parsed.data.title,
    body: parsed.data.body,
    audience: parsed.data.audience,
    created_by: auth.user.id,
  });
  if (error) return { ok: false, message: error.message };

  // The announcements_notify trigger fans out in-app notifications.
  revalidatePath("/admin/announcements");
  revalidatePath("/student/dashboard");
  revalidatePath("/recruiter/dashboard");
  return { ok: true, message: "Announcement published to the selected audience." };
}

export async function updateAnnouncementAction(formData: FormData): Promise<FormResult> {
  const auth = await checkRole("admin");
  if (!auth.ok) return { ok: false, message: auth.message };

  const announcementId = Number(formData.get("announcementId"));
  if (!Number.isInteger(announcementId) || announcementId <= 0) {
    return { ok: false, message: "Invalid announcement." };
  }

  const parsed = announcementUpdateSchema.safeParse({
    title: formData.get("title"),
    body: formData.get("body"),
    audience: formData.get("audience"),
  });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Invalid input." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("announcements")
    .update({ title: parsed.data.title, body: parsed.data.body, audience: parsed.data.audience })
    .eq("id", announcementId);
  if (error) return { ok: false, message: error.message };

  revalidatePath("/admin/announcements");
  return { ok: true, message: "Announcement updated." };
}

export async function createResourceAction(
  _prev: FormResult | null,
  formData: FormData,
): Promise<FormResult> {
  const auth = await checkRole("admin");
  if (!auth.ok) return { ok: false, message: auth.message };

  const parsed = resourceUpdateSchema.safeParse({
    title: formData.get("title"),
    category: formData.get("category"),
    url: formData.get("url"),
    description: formData.get("description"),
    skillName: formData.get("skillName"),
  });
  if (!parsed.success) {
    return { ok: false, message: "Please fix the highlighted fields.", fieldErrors: fieldErrorsFromZod(parsed.error) };
  }

  const supabase = await createClient();

  // Optional skill tag: find-or-create by name (custom skills).
  let skillId: number | null = null;
  if (parsed.data.skillName) {
    const { data: skills, error: skillError } = await supabase.rpc("find_or_create_skills", {
      p_names: [parsed.data.skillName],
    });
    if (skillError) return { ok: false, message: skillError.message };
    skillId = skills?.[0]?.skill_id ?? null;
  }

  const { error } = await supabase.from("resources").insert({
    title: parsed.data.title,
    category: parsed.data.category,
    url: parsed.data.url,
    description: parsed.data.description ?? null,
    skill_id: skillId,
    created_by: auth.user.id,
  });
  if (error) return { ok: false, message: error.message };

  revalidatePath("/admin/resources");
  revalidatePath("/student/preparation");
  return { ok: true, message: "Resource published." };
}

export async function updateResourceAction(formData: FormData): Promise<FormResult> {
  const auth = await checkRole("admin");
  if (!auth.ok) return { ok: false, message: auth.message };

  const resourceId = Number(formData.get("resourceId"));
  if (!Number.isInteger(resourceId) || resourceId <= 0) return { ok: false, message: "Invalid resource." };

  const parsed = resourceUpdateSchema.safeParse({
    title: formData.get("title"),
    category: formData.get("category"),
    url: formData.get("url"),
    description: formData.get("description"),
    skillName: formData.get("skillName"),
  });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Invalid input." };

  const supabase = await createClient();

  let skillId: number | null = null;
  if (parsed.data.skillName) {
    const { data: skills, error: skillError } = await supabase.rpc("find_or_create_skills", {
      p_names: [parsed.data.skillName],
    });
    if (skillError) return { ok: false, message: skillError.message };
    skillId = skills?.[0]?.skill_id ?? null;
  }

  const { error } = await supabase
    .from("resources")
    .update({
      title: parsed.data.title,
      category: parsed.data.category,
      url: parsed.data.url,
      description: parsed.data.description ?? null,
      skill_id: skillId,
    })
    .eq("id", resourceId);
  if (error) return { ok: false, message: error.message };

  revalidatePath("/admin/resources");
  revalidatePath("/student/preparation");
  return { ok: true, message: "Resource updated." };
}
