import type { Metadata } from "next";
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { getOwnJobs } from "@/lib/queries/recruiter";
import { getUnreadCount } from "@/lib/queries/profiles";
import { JobStatusBadge } from "@/components/shared/status-badge";
import { EmptyState, ErrorState } from "@/components/shared/data-state";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Recruiter dashboard",
};

export default async function RecruiterDashboardPage() {
  const user = await requireRole("recruiter");

  let jobs: Awaited<ReturnType<typeof getOwnJobs>> = [];
  let unread = 0;
  let loadError: string | null = null;
  try {
    [jobs, unread] = await Promise.all([getOwnJobs(), getUnreadCount(user.id)]);
  } catch (error) {
    loadError = error instanceof Error ? error.message : "Could not load your dashboard.";
  }

  const counts = { pending: 0, approved: 0, rejected: 0, closed: 0 };
  for (const job of jobs ?? []) {
    if (job.status in counts) counts[job.status as keyof typeof counts] += 1;
  }

  return (
    <>
      <PageHeader
        title="Recruiter dashboard"
        description="Your job postings and their approval status."
      >
        <Button asChild>
          <Link href="/recruiter/jobs/new">Post a job</Link>
        </Button>
      </PageHeader>

      {loadError ? <ErrorState message={loadError} /> : null}

      {!loadError ? (
        <div className="grid gap-6">
          <div className="grid gap-4 sm:grid-cols-4">
            {(
              [
                ["Pending review", counts.pending],
                ["Approved", counts.approved],
                ["Rejected", counts.rejected],
                ["Closed", counts.closed],
              ] as const
            ).map(([label, value]) => (
              <Card key={label}>
                <CardHeader>
                  <CardDescription>{label}</CardDescription>
                  <CardTitle className="text-3xl">{value}</CardTitle>
                </CardHeader>
              </Card>
            ))}
          </div>

          <Card>
            <CardHeader className="flex-row items-start justify-between space-y-0">
              <div>
                <CardTitle>My jobs</CardTitle>
                <CardDescription>Approval is done by the placement cell.</CardDescription>
              </div>
              <Button variant="outline" size="sm" asChild>
                <Link href="/recruiter/jobs">Manage jobs</Link>
              </Button>
            </CardHeader>
            <CardContent>
              {jobs.length === 0 ? (
                <EmptyState
                  title="No jobs posted yet"
                  description="Create your company profile and post your first job."
                >
                  <Link href="/recruiter/company" className="text-sm font-medium text-primary hover:underline">
                    Set up company
                  </Link>
                </EmptyState>
              ) : (
                <ul className="grid gap-3">
                  {jobs.slice(0, 5).map((job) => (
                    <li key={job.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3">
                      <div className="min-w-0">
                        <p className="font-medium">{job.title}</p>
                        <p className="text-sm text-muted-foreground">
                          {job.companies?.name} · {job.job_type === "full_time" ? "Full-time" : "Internship"}
                          {job.deadline ? ` · closes ${new Date(`${job.deadline}T23:59:59`).toLocaleDateString()}` : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <JobStatusBadge status={job.status} />
                        <Button variant="outline" size="sm" asChild>
                          <Link href={`/recruiter/jobs/${job.id}/applicants`}>Applicants</Link>
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          {unread > 0 ? (
            <p className="text-sm text-muted-foreground">
              You have{" "}
              <Link href="/recruiter/notifications" className="font-medium text-primary hover:underline">
                {unread} unread notification{unread === 1 ? "" : "s"}
              </Link>
              .
            </p>
          ) : null}
        </div>
      ) : null}
    </>
  );
}
