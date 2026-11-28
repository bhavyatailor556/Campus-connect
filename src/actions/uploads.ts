"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { checkRole } from "@/lib/auth";
import { certificationUploadSchema, resumeFileSchema } from "@/lib/validation";
import { fieldErrorsFromZod, type FormResult } from "./types";

/**
 * Private-file Server Actions (resumes and certifications).
 *
 * Rules enforced here, matching the database contract:
 *  - student role + active account (checkRole)
 *  - Zod file validation: type + empty + 2 MB cap
 *  - random storage names under the caller's own `<uid>/` prefix
 *    (the Storage policies require that prefix)
 *  - resumes: one active per student (DB trigger), delete blocked when the
 *    resume is referenced by an application (FK) — reported as a friendly error
 */

const RESUME_BUCKET = "resumes";
const CERT_BUCKET = "certifications";

function friendlyStorageError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("row-level security") || m.includes("permission")) {
    return "Upload rejected by storage security policy.";
  }
  if (m.includes("payload too large") || m.includes("exceeded")) {
    return "File exceeds the 2 MB limit.";
  }
  if (m.includes("mime") || m.includes("type")) {
    return "This file type is not allowed for this bucket.";
  }
  return message;
}

export async function uploadResumeAction(
  _prev: FormResult | null,
  formData: FormData,
): Promise<FormResult> {
  const auth = await checkRole("student");
  if (!auth.ok) return { ok: false, message: auth.message };

  const parsed = z.object({ file: resumeFileSchema }).safeParse({
    file: formData.get("file"),
  });
  if (!parsed.success) {
    return {
      ok: false,
      message: "Please choose a valid file.",
      fieldErrors: fieldErrorsFromZod(parsed.error),
    };
  }
  const file = parsed.data.file;

  const supabase = await createClient();
  const path = `${auth.user.id}/${crypto.randomUUID()}.pdf`;
  const { error: uploadError } = await supabase.storage
    .from(RESUME_BUCKET)
    .upload(path, file, { contentType: file.type, upsert: false });
  if (uploadError) return { ok: false, message: friendlyStorageError(uploadError.message) };

  const { error: insertError } = await supabase.from("resumes").insert({
    student_id: auth.user.id,
    original_name: file.name,
    storage_path: path,
    is_active: true,
  });
  if (insertError) {
    // Keep storage and database consistent: remove the orphan object.
    await supabase.storage.from(RESUME_BUCKET).remove([path]);
    return { ok: false, message: insertError.message };
  }

  revalidatePath("/student/profile");
  return { ok: true, message: "Resume uploaded. It is now your active resume." };
}

async function loadOwnResume(supabase: Awaited<ReturnType<typeof createClient>>, resumeId: number) {
  const { data } = await supabase
    .from("resumes")
    .select("id, student_id, storage_path")
    .eq("id", resumeId)
    .single();
  return data;
}

/** Deactivate a resume (soft delete — the record and file are kept). */
export async function setResumeActiveAction(formData: FormData): Promise<FormResult> {
  const auth = await checkRole("student");
  if (!auth.ok) return { ok: false, message: auth.message };

  const resumeId = Number(formData.get("resumeId"));
  const isActive = formData.get("isActive") === "true";
  if (!Number.isInteger(resumeId) || resumeId <= 0) {
    return { ok: false, message: "Invalid resume." };
  }

  const supabase = await createClient();
  const resume = await loadOwnResume(supabase, resumeId);
  if (!resume || resume.student_id !== auth.user.id) {
    return { ok: false, message: "Resume not found." };
  }

  // Only one active resume per student (partial unique index): switching the
  // active one first clears the others, then marks the target.
  if (isActive) {
    const { error } = await supabase
      .from("resumes")
      .update({ is_active: false })
      .eq("student_id", auth.user.id)
      .eq("is_active", true);
    if (error) return { ok: false, message: error.message };
  }
  const { error } = await supabase
    .from("resumes")
    .update({ is_active: isActive })
    .eq("id", resumeId)
    .eq("student_id", auth.user.id);
  if (error) return { ok: false, message: error.message };

  revalidatePath("/student/profile");
  return { ok: true, message: isActive ? "Resume activated." : "Resume deactivated." };
}

/** Hard delete: removes the storage object and the row (own rows only). */
export async function deleteResumeAction(formData: FormData): Promise<FormResult> {
  const auth = await checkRole("student");
  if (!auth.ok) return { ok: false, message: auth.message };

  const resumeId = Number(formData.get("resumeId"));
  if (!Number.isInteger(resumeId) || resumeId <= 0) {
    return { ok: false, message: "Invalid resume." };
  }

  const supabase = await createClient();
  const resume = await loadOwnResume(supabase, resumeId);
  if (!resume || resume.student_id !== auth.user.id) {
    return { ok: false, message: "Resume not found." };
  }

  const { error } = await supabase
    .from("resumes")
    .delete()
    .eq("id", resumeId)
    .eq("student_id", auth.user.id);
  if (error) {
    const m = error.message.toLowerCase();
    if (m.includes("foreign key") || m.includes("referenced")) {
      return {
        ok: false,
        message: "This resume is attached to an application and cannot be deleted. Deactivate it instead.",
      };
    }
    return { ok: false, message: error.message };
  }

  await supabase.storage.from(RESUME_BUCKET).remove([resume.storage_path]);
  revalidatePath("/student/profile");
  return { ok: true, message: "Resume deleted." };
}

/** Short-lived signed URL for the owner to view their own resume. */
export async function getResumeViewUrlAction(formData: FormData): Promise<FormResult> {
  const auth = await checkRole("student");
  if (!auth.ok) return { ok: false, message: auth.message };

  const resumeId = Number(formData.get("resumeId"));
  if (!Number.isInteger(resumeId) || resumeId <= 0) {
    return { ok: false, message: "Invalid resume." };
  }

  const supabase = await createClient();
  const resume = await loadOwnResume(supabase, resumeId);
  if (!resume || resume.student_id !== auth.user.id) {
    return { ok: false, message: "Resume not found." };
  }

  const { data, error } = await supabase.storage
    .from(RESUME_BUCKET)
    .createSignedUrl(resume.storage_path, 60);
  if (error || !data) return { ok: false, message: "Could not create a view link." };

  return { ok: true, redirectTo: data.signedUrl };
}

export async function uploadCertificationAction(
  _prev: FormResult | null,
  formData: FormData,
): Promise<FormResult> {
  const auth = await checkRole("student");
  if (!auth.ok) return { ok: false, message: auth.message };

  const parsed = certificationUploadSchema.safeParse({
    file: formData.get("file"),
    title: formData.get("title"),
    issuer: formData.get("issuer"),
    issuedOn: formData.get("issuedOn"),
  });
  if (!parsed.success) {
    return {
      ok: false,
      message: "Please fix the highlighted fields.",
      fieldErrors: fieldErrorsFromZod(parsed.error),
    };
  }
  const { file, title, issuer, issuedOn } = parsed.data;

  let storagePath: string | null = null;
  const supabase = await createClient();

  if (file) {
    const ext = file.type === "application/pdf" ? "pdf" : file.type === "image/png" ? "png" : "jpg";
    storagePath = `${auth.user.id}/${crypto.randomUUID()}.${ext}`;
    const { error: uploadError } = await supabase.storage
      .from(CERT_BUCKET)
      .upload(storagePath, file, { contentType: file.type, upsert: false });
    if (uploadError) return { ok: false, message: friendlyStorageError(uploadError.message) };
  }

  const { error: insertError } = await supabase.from("certifications").insert({
    student_id: auth.user.id,
    title,
    issuer: issuer ?? null,
    issued_on: issuedOn ?? null,
    storage_path: storagePath,
  });
  if (insertError) {
    if (storagePath) await supabase.storage.from(CERT_BUCKET).remove([storagePath]);
    return { ok: false, message: insertError.message };
  }

  revalidatePath("/student/profile");
  return { ok: true, message: "Certification added." };
}

export async function updateCertificationAction(formData: FormData): Promise<FormResult> {
  const auth = await checkRole("student");
  if (!auth.ok) return { ok: false, message: auth.message };

  const certId = Number(formData.get("certificationId"));
  if (!Number.isInteger(certId) || certId <= 0) return { ok: false, message: "Invalid certification." };

  const parsed = certificationUploadSchema
    .pick({ title: true, issuer: true, issuedOn: true })
    .safeParse({
      title: formData.get("title"),
      issuer: formData.get("issuer"),
      issuedOn: formData.get("issuedOn"),
    });
  if (!parsed.success) return { ok: false, message: "Invalid input." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("certifications")
    .update({ title: parsed.data.title, issuer: parsed.data.issuer ?? null, issued_on: parsed.data.issuedOn ?? null })
    .eq("id", certId)
    .eq("student_id", auth.user.id);
  if (error) return { ok: false, message: error.message };

  revalidatePath("/student/profile");
  return { ok: true, message: "Certification updated." };
}

export async function deleteCertificationAction(formData: FormData): Promise<FormResult> {
  const auth = await checkRole("student");
  if (!auth.ok) return { ok: false, message: auth.message };

  const certId = Number(formData.get("certificationId"));
  if (!Number.isInteger(certId) || certId <= 0) return { ok: false, message: "Invalid certification." };

  const supabase = await createClient();
  const { data: cert } = await supabase
    .from("certifications")
    .select("id, student_id, storage_path")
    .eq("id", certId)
    .single();
  if (!cert || cert.student_id !== auth.user.id) {
    return { ok: false, message: "Certification not found." };
  }

  const { error } = await supabase
    .from("certifications")
    .delete()
    .eq("id", certId)
    .eq("student_id", auth.user.id);
  if (error) return { ok: false, message: error.message };

  if (cert.storage_path) {
    await supabase.storage.from(CERT_BUCKET).remove([cert.storage_path]);
  }
  revalidatePath("/student/profile");
  return { ok: true, message: "Certification deleted." };
}

/** Short-lived signed URL for a certificate file the student owns. */
export async function getCertificationViewUrlAction(formData: FormData): Promise<FormResult> {
  const auth = await checkRole("student");
  if (!auth.ok) return { ok: false, message: auth.message };

  const certId = Number(formData.get("certificationId"));
  if (!Number.isInteger(certId) || certId <= 0) return { ok: false, message: "Invalid certification." };

  const supabase = await createClient();
  const { data: cert } = await supabase
    .from("certifications")
    .select("id, student_id, storage_path")
    .eq("id", certId)
    .single();
  if (!cert || cert.student_id !== auth.user.id || !cert.storage_path) {
    return { ok: false, message: "Certificate not found." };
  }

  const { data, error } = await supabase.storage
    .from(CERT_BUCKET)
    .createSignedUrl(cert.storage_path, 60);
  if (error || !data) return { ok: false, message: "Could not create a view link." };

  return { ok: true, redirectTo: data.signedUrl };
}
