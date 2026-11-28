import type { Metadata } from "next";
import { requireRole } from "@/lib/auth";
import { getAllDrives } from "@/lib/queries/admin";
import { DriveDialog } from "@/components/admin/content-dialogs";
import { EmptyState, ErrorState } from "@/components/shared/data-state";
import { PageHeader } from "@/components/layout/page-header";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Placement drives",
};

export default async function AdminDrivesPage() {
  await requireRole("admin");

  let drives: Awaited<ReturnType<typeof getAllDrives>> = [];
  let loadError: string | null = null;
  try {
    drives = await getAllDrives();
  } catch (error) {
    loadError = error instanceof Error ? error.message : "Could not load drives.";
  }

  return (
    <>
      <PageHeader
        title="Placement drives"
        description="Drives are visible to all users. Deletion is not part of the approved schema — edit instead."
      >
        <DriveDialog />
      </PageHeader>

      {loadError ? <ErrorState message={loadError} /> : null}

      {!loadError ? (
        drives.length === 0 ? (
          <EmptyState title="No drives yet" description="Publish your first placement drive." />
        ) : (
          <div className="grid gap-4">
            {drives.map((drive) => (
              <Card key={drive.id}>
                <CardHeader className="flex-row items-start justify-between space-y-0">
                  <div className="min-w-0">
                    <CardTitle className="text-base">{drive.title}</CardTitle>
                    <CardDescription>
                      {drive.drive_date ? new Date(`${drive.drive_date}T00:00:00`).toLocaleDateString() : "No date"}
                      {drive.venue ? ` · ${drive.venue}` : ""}
                    </CardDescription>
                  </div>
                  <DriveDialog
                    drive={{
                      id: drive.id,
                      title: drive.title,
                      drive_date: drive.drive_date,
                      venue: drive.venue,
                      description: drive.description,
                    }}
                  />
                </CardHeader>
                {drive.description ? (
                  <CardContent>
                    <p className="text-sm text-muted-foreground">{drive.description}</p>
                  </CardContent>
                ) : null}
              </Card>
            ))}
          </div>
        )
      ) : null}
    </>
  );
}
