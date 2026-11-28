import type { Metadata } from "next";
import { requireRole } from "@/lib/auth";
import { getAllAnnouncements } from "@/lib/queries/admin";
import { AnnouncementDialog } from "@/components/admin/content-dialogs";
import { EmptyState, ErrorState } from "@/components/shared/data-state";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Announcements",
};

export default async function AdminAnnouncementsPage() {
  await requireRole("admin");

  let announcements: Awaited<ReturnType<typeof getAllAnnouncements>> = [];
  let loadError: string | null = null;
  try {
    announcements = await getAllAnnouncements();
  } catch (error) {
    loadError = error instanceof Error ? error.message : "Could not load announcements.";
  }

  return (
    <>
      <PageHeader
        title="Announcements"
        description="Fans out in-app notifications to the chosen audience (no email)."
      >
        <AnnouncementDialog />
      </PageHeader>

      {loadError ? <ErrorState message={loadError} /> : null}

      {!loadError ? (
        announcements.length === 0 ? (
          <EmptyState title="No announcements yet" description="Publish one to reach students and recruiters." />
        ) : (
          <div className="grid gap-4">
            {announcements.map((announcement) => (
              <Card key={announcement.id}>
                <CardHeader className="flex-row items-start justify-between space-y-0">
                  <div className="min-w-0">
                    <CardTitle className="text-base">{announcement.title}</CardTitle>
                    <CardDescription>
                      {new Date(announcement.created_at).toLocaleString()}
                    </CardDescription>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary" className="capitalize">
                      {announcement.audience === "all" ? "everyone" : announcement.audience}
                    </Badge>
                    <AnnouncementDialog
                      announcement={{
                        id: announcement.id,
                        title: announcement.title,
                        body: announcement.body,
                        audience: announcement.audience,
                      }}
                    />
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="whitespace-pre-line text-sm text-muted-foreground">
                    {announcement.body}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        )
      ) : null}
    </>
  );
}
