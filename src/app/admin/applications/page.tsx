import type { Metadata } from "next";
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { getAllApplications } from "@/lib/queries/admin";
import { ApplicationStatusBadge } from "@/components/shared/status-badge";
import { EmptyState, ErrorState } from "@/components/shared/data-state";
import { PageHeader } from "@/components/layout/page-header";
import {
  Card,
  CardContent,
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
  title: "Applications",
};

export default async function AdminApplicationsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  await requireRole("admin");
  const { status } = await searchParams;

  let applications: Awaited<ReturnType<typeof getAllApplications>> = [];
  let loadError: string | null = null;
  try {
    applications = await getAllApplications(status);
  } catch (error) {
    loadError = error instanceof Error ? error.message : "Could not load applications.";
  }

  const filters = [undefined, "applied", "shortlisted", "interview_scheduled", "selected", "rejected"] as const;

  return (
    <>
      <PageHeader
        title="Applications"
        description="Read-only monitoring — status changes belong to the job owner."
      />

      <div className="mb-4 flex flex-wrap gap-2">
        {filters.map((filter) => (
          <Link
            key={filter ?? "all"}
            href={filter ? `/admin/applications?status=${filter}` : "/admin/applications"}
            className={`rounded-md border px-3 py-1.5 text-sm capitalize ${
              (status ?? undefined) === filter
                ? "border-primary bg-primary text-primary-foreground"
                : "hover:bg-muted"
            }`}
          >
            {filter?.replaceAll("_", " ") ?? "All"}
          </Link>
        ))}
      </div>

      {loadError ? <ErrorState message={loadError} /> : null}

      {!loadError ? (
        applications.length === 0 ? (
          <EmptyState title="No applications" description="No applications match this filter." />
        ) : (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                {applications.length} application{applications.length === 1 ? "" : "s"}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Student</TableHead>
                      <TableHead>Job</TableHead>
                      <TableHead>Company</TableHead>
                      <TableHead>Applied</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {applications.map((application) => (
                      <TableRow key={application.id}>
                        <TableCell className="font-medium">
                          {application.student?.full_name ?? "—"}
                          <p className="text-xs text-muted-foreground">{application.student?.email}</p>
                        </TableCell>
                        <TableCell>
                          <Link href={`/student/jobs/${application.job_id}`} className="hover:underline">
                            {application.jobs?.title ?? `#${application.job_id}`}
                          </Link>
                        </TableCell>
                        <TableCell>{application.jobs?.companies?.name ?? "—"}</TableCell>
                        <TableCell>{new Date(application.applied_at).toLocaleDateString()}</TableCell>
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
        )
      ) : null}
    </>
  );
}
