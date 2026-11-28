import type { Metadata } from "next";
import { requireRole } from "@/lib/auth";
import { getResources, type Resource } from "@/lib/queries/jobs";
import { EmptyState, ErrorState } from "@/components/shared/data-state";
import { PageHeader } from "@/components/layout/page-header";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ExternalLinkIcon, BookOpenIcon } from "lucide-react";

export const metadata: Metadata = {
  title: "Placement preparation",
};

export default async function StudentPreparationPage() {
  await requireRole("student");

  let resources: Resource[] = [];
  let loadError: string | null = null;
  try {
    resources = await getResources();
  } catch (error) {
    loadError = error instanceof Error ? error.message : "Could not load resources.";
  }

  const byCategory = new Map<string, Resource[]>();
  for (const resource of resources ?? []) {
    const list = byCategory.get(resource.category) ?? [];
    list.push(resource);
    byCategory.set(resource.category, list);
  }

  return (
    <>
      <PageHeader
        title="Placement preparation"
        description="Curated learning resources from the placement cell."
      />

      {loadError ? <ErrorState message={loadError} /> : null}

      {!loadError ? (
        resources.length === 0 ? (
          <EmptyState
            icon={<BookOpenIcon className="size-8" aria-hidden />}
            title="No resources yet"
            description="The placement cell publishes preparation material here."
          />
        ) : (
          <div className="grid gap-6">
            {[...byCategory.entries()].map(([category, items]) =>
              items === undefined ? null : (
              <Card key={category}>
                <CardHeader>
                  <CardTitle className="text-base">{category}</CardTitle>
                  <CardDescription>
                    {items.length} resource{items.length === 1 ? "" : "s"}
                  </CardDescription>
                </CardHeader>
                <CardContent className="grid gap-3">
                  {items.map((resource) => (
                    <div
                      key={resource.id}
                      className="flex flex-wrap items-start justify-between gap-2 rounded-md border p-3"
                    >
                      <div className="min-w-0">
                        <a
                          href={resource.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 font-medium text-primary hover:underline"
                        >
                          {resource.title}
                          <ExternalLinkIcon className="size-3.5" aria-hidden />
                        </a>
                        {resource.description ? (
                          <p className="mt-1 text-sm text-muted-foreground">{resource.description}</p>
                        ) : null}
                      </div>
                      <div className="flex items-center gap-2">
                        {resource.skills?.name ? (
                          <Badge variant="secondary">{resource.skills.name}</Badge>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
              ),
            )}
          </div>
        )
      ) : null}
    </>
  );
}
