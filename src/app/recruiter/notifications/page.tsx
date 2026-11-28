import type { Metadata } from "next";
import { requireRole } from "@/lib/auth";
import { getNotifications } from "@/lib/queries/profiles";
import { NotificationList } from "@/components/notifications/notification-list";
import { ErrorState } from "@/components/shared/data-state";
import { PageHeader } from "@/components/layout/page-header";
import type { Tables } from "@/types/database";

export const metadata: Metadata = {
  title: "Notifications",
};

export default async function RecruiterNotificationsPage() {
  const user = await requireRole("recruiter");

  let notifications: Tables<"notifications">["Row"][] = [];
  let loadError: string | null = null;
  try {
    notifications = await getNotifications(user.id);
  } catch (error) {
    loadError = error instanceof Error ? error.message : "Could not load notifications.";
  }

  return (
    <>
      <PageHeader title="Notifications" description="Job reviews and new applications appear here." />
      {loadError ? (
        <ErrorState message={loadError} />
      ) : (
        <NotificationList notifications={notifications} />
      )}
    </>
  );
}
