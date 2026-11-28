import type { Metadata } from "next";
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { getMyApplications } from "@/lib/queries/jobs";
import { ApplicationStatusBadge } from "@/components/shared/status-badge";
import { EmptyState, ErrorState } from "@/components/shared/data-state";
import { PageHeader } from "@/components/layout/page-header";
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
  title: "My applications",
};

export default async function StudentApplicationsPage() {
  await requireRole("student");

  let applications: Awaited<ReturnType<typeof getMyApplications>> = [];
  let loadError: string | null = null;
  try {
    applications = await getMyApplications();
  } catch (error) {
    loadError = error instanceof Error ? error.message : "Could not load applications.";
  }

  return (
    <>
      <PageHeader
        title="My applications"
        description="Status updates arrive instantly and by email if you opted in."
      />

      {loadError ? (
        <ErrorState message={loadError} />
      ) : applications.length === 0 ? (
        <EmptyState
          title="No applications yet"
          description="Browse open jobs and apply with your active resume."
        >
          <Link href="/student/jobs" className="text-sm font-medium text-primary hover:underline">
            Browse jobs
          </Link>
        </EmptyState>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{applications.length} application{applications.length === 1 ? "" : "s"}</CardTitle>
            <CardDescription>Selected and rejected are final outcomes.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Job</TableHead>
                    <TableHead>Company</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Applied</TableHead>
                    <TableHead>Last update</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {applications.map((application) => (
                    <TableRow key={application.id}>
                      <TableCell className="font-medium">
                        <Link href={`/student/jobs/${application.job_id}`} className="hover:underline">
                          {application.jobs?.title ?? `#${application.job_id}`}
                        </Link>
                      </TableCell>
                      <TableCell>{application.jobs?.companies?.name ?? "—"}</TableCell>
                      <TableCell>
                        {application.jobs?.job_type === "full_time" ? "Full-time" : "Internship"}
                      </TableCell>
                      <TableCell>{new Date(application.applied_at).toLocaleDateString()}</TableCell>
                      <TableCell>{new Date(application.updated_at).toLocaleString()}</TableCell>
                      <TableCell>
                        <ApplicationStatusBadge status={application.status} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}
    </>
  );
}
