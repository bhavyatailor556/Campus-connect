import type { Metadata } from "next";
import { requireRole } from "@/lib/auth";
import { getAllResources } from "@/lib/queries/admin";
import { ResourceDialog } from "@/components/admin/content-dialogs";
import { EmptyState, ErrorState } from "@/components/shared/data-state";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Learning resources",
};

export default async function AdminResourcesPage() {
  await requireRole("admin");

  let resources: Awaited<ReturnType<typeof getAllResources>> = [];
  let loadError: string | null = null;
  try {
    resources = await getAllResources();
  } catch (error) {
    loadError = error instanceof Error ? error.message : "Could not load resources.";
  }

  return (
    <>
      <PageHeader
        title="Learning resources"
        description="Shown on the student preparation page and in skill-gap recommendations."
      >
        <ResourceDialog />
      </PageHeader>

      {loadError ? <ErrorState message={loadError} /> : null}

      {!loadError ? (
        resources.length === 0 ? (
          <EmptyState title="No resources yet" description="Publish preparation material for students." />
        ) : (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{resources.length} resource{resources.length === 1 ? "" : "s"}</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="grid gap-3">
                {resources.map((resource) => (
                  <li
                    key={resource.id}
                    className="flex flex-wrap items-start justify-between gap-2 rounded-md border p-3"
                  >
                    <div className="min-w-0">
                      <a
                        href={resource.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-medium text-primary hover:underline"
                      >
                        {resource.title}
                      </a>
                      <p className="text-xs text-muted-foreground">
                        {resource.category}
                        {resource.description ? ` · ${resource.description}` : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {resource.skills?.name ? (
                        <Badge variant="secondary">{resource.skills.name}</Badge>
                      ) : null}
                      <ResourceDialog
                        resource={{
                          id: resource.id,
                          title: resource.title,
                          category: resource.category,
                          url: resource.url,
                          description: resource.description,
                          skill_name: resource.skills?.name ?? null,
                        }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        )
      ) : null}
    </>
  );
}
