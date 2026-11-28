import type { Metadata } from "next";
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { getOwnJobs } from "@/lib/queries/recruiter";
import { JobStatusBadge } from "@/components/shared/status-badge";
import { CloseJobButton } from "@/components/recruiter/close-job-button";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const metadata: Metadata = {
  title: "My jobs",
};

export default async function RecruiterJobsPage() {
  await requireRole("recruiter");

  let jobs: Awaited<ReturnType<typeof getOwnJobs>> = [];
  let loadError: string | null = null;
  try {
    jobs = await getOwnJobs();
  } catch (error) {
    loadError = error instanceof Error ? error.message : "Could not load your jobs.";
  }

  return (
    <>
      <PageHeader title="My jobs" description="Post, edit and close your openings.">
        <Button asChild>
          <Link href="/recruiter/jobs/new">Post a job</Link>
        </Button>
      </PageHeader>

      {loadError ? <ErrorState message={loadError} /> : null}

      {!loadError ? (
        jobs.length === 0 ? (
          <EmptyState
            title="No jobs yet"
            description="Create your company profile, then post your first job for approval."
          >
            <Link href="/recruiter/company" className="text-sm font-medium text-primary hover:underline">
              Set up company
            </Link>
          </EmptyState>
        ) : (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{jobs.length} job{jobs.length === 1 ? "" : "s"}</CardTitle>
              <CardDescription>
                Approved jobs appear to students; editing an approved job returns it to pending.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Job</TableHead>
                      <TableHead>Company</TableHead>
                      <TableHead>Deadline</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {jobs.map((job) => (
                      <TableRow key={job.id}>
                        <TableCell className="font-medium">{job.title}</TableCell>
                        <TableCell>{job.companies?.name ?? "—"}</TableCell>
                        <TableCell>
                          {job.deadline
                            ? new Date(`${job.deadline}T23:59:59`).toLocaleDateString()
                            : "—"}
                        </TableCell>
                        <TableCell>
                          <JobStatusBadge status={job.status} />
                          {job.status === "rejected" && job.review_note ? (
                            <p className="mt-1 max-w-56 text-xs text-muted-foreground">
                              Note: {job.review_note}
                            </p>
                          ) : null}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1.5">
                            <Button variant="outline" size="sm" asChild>
                              <Link href={`/recruiter/jobs/${job.id}/applicants`}>Applicants</Link>
                            </Button>
                            {job.status !== "closed" ? (
                              <Button variant="outline" size="sm" asChild>
                                <Link href={`/recruiter/jobs/${job.id}/edit`}>Edit</Link>
                              </Button>
                            ) : null}
                            <CloseJobButton jobId={job.id} status={job.status} />
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        )
      ) : null}
    </>
  );
}
