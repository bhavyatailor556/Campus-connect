"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { checkRole } from "@/lib/auth";
import { type FormResult } from "./types";

/**
 * Mark a notification read/unread. Any verified active user can do this for
 * their own rows: the RLS policy limits updates to user_id = auth.uid() and
 * the column grant allows only `is_read` — nothing else is writable.
 */
export async function setNotificationReadAction(formData: FormData): Promise<FormResult> {
  const auth = await checkRole();
  if (!auth.ok) return { ok: false, message: auth.message };

  const notificationId = Number(formData.get("notificationId"));
  const isRead = formData.get("isRead") === "true";
  if (!Number.isInteger(notificationId) || notificationId <= 0) {
    return { ok: false, message: "Invalid notification." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("notifications")
    .update({ is_read: isRead })
    .eq("id", notificationId)
    .eq("user_id", auth.user.id);
  if (error) return { ok: false, message: error.message };

  revalidatePath("/student/notifications");
  revalidatePath("/recruiter/notifications");
  revalidatePath("/admin/notifications");
  return { ok: true };
}

/** Mark every unread notification of the caller as read. */
export async function markAllNotificationsReadAction(): Promise<FormResult> {
  const auth = await checkRole();
  if (!auth.ok) return { ok: false, message: auth.message };

  const supabase = await createClient();
  const { error } = await supabase
    .from("notifications")
    .update({ is_read: true })
    .eq("user_id", auth.user.id)
    .eq("is_read", false);
  if (error) return { ok: false, message: error.message };

  revalidatePath("/student/notifications");
  revalidatePath("/recruiter/notifications");
  revalidatePath("/admin/notifications");
  return { ok: true };
}
