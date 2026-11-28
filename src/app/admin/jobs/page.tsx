import type { Metadata } from "next";
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { getAllJobs } from "@/lib/queries/admin";
import { JobReviewActions } from "@/components/admin/admin-controls";
import { JobStatusBadge } from "@/components/shared/status-badge";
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
  title: "Job review",
};

export default async function AdminJobsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  await requireRole("admin");
  const { status } = await searchParams;

  let jobs: Awaited<ReturnType<typeof getAllJobs>> = [];
  let loadError: string | null = null;
  try {
    jobs = await getAllJobs(status);
  } catch (error) {
    loadError = error instanceof Error ? error.message : "Could not load jobs.";
  }

  const filters = [undefined, "pending", "approved", "rejected", "closed"] as const;

  return (
    <>
      <PageHeader
        title="Job review"
        description="Only approved jobs are visible to students. Rejections include a note for the recruiter."
      />

      <div className="mb-4 flex flex-wrap gap-2">
        {filters.map((filter) => (
          <Link
            key={filter ?? "all"}
            href={filter ? `/admin/jobs?status=${filter}` : "/admin/jobs"}
            className={`rounded-md border px-3 py-1.5 text-sm capitalize ${
              (status ?? undefined) === filter
                ? "border-primary bg-primary text-primary-foreground"
                : "hover:bg-muted"
            }`}
          >
            {filter ?? "All"}
          </Link>
        ))}
      </div>

      {loadError ? <ErrorState message={loadError} /> : null}

      {!loadError ? (
        jobs.length === 0 ? (
          <EmptyState title="No jobs" description="No jobs match this filter." />
        ) : (
          <div className="grid gap-4">
            {jobs.map((job) => (
              <Card key={job.id}>
                <CardHeader>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <CardTitle className="text-base">{job.title}</CardTitle>
                      <CardDescription>
                        {job.companies?.name ?? "—"} · posted by{" "}
                        {job.posted_by_profile?.full_name ?? "unknown"} ·{" "}
                        {job.job_type === "full_time" ? "Full-time" : "Internship"}
                        {job.deadline
                          ? ` · closes ${new Date(`${job.deadline}T23:59:59`).toLocaleDateString()}`
                          : ""}
                      </CardDescription>
                    </div>
                    <JobStatusBadge status={job.status} />
                  </div>
                </CardHeader>
                <CardContent className="grid gap-3">
                  <p className="line-clamp-3 text-sm text-muted-foreground">{job.description}</p>
                  {job.review_note ? (
                    <p className="rounded-md border border-dashed p-2 text-sm">
                      <span className="font-medium">Review note:</span> {job.review_note}
                    </p>
                  ) : null}
                  <div className="flex justify-end">
                    <JobReviewActions jobId={job.id} status={job.status} />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )
      ) : null}
    </>
  );
}
