import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { getApplicantsForJob, getOwnJob } from "@/lib/queries/recruiter";
import { ApplicationStatusBadge } from "@/components/shared/status-badge";
import { ApplicantStatusMenu, ViewResumeButton } from "@/components/recruiter/applicant-controls";
import { EmptyState, ErrorState } from "@/components/shared/data-state";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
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
  title: "Applicants",
};

export default async function RecruiterApplicantsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireRole("recruiter");
  const { id } = await params;
  const jobId = Number(id);
  if (!Number.isInteger(jobId) || jobId <= 0) notFound();

  const [job, applicants] = await Promise.all([getOwnJob(jobId), getApplicantsForJob(jobId)]);

  if (!job) {
    return (
      <ErrorState
        title="Job not found"
        message="You can only view applicants for your own jobs."
      />
    );
  }

  return (
    <>
      <PageHeader
        title={`Applicants — ${job.title}`}
        description={`${applicants.length} applicant${applicants.length === 1 ? "" : "s"} · ${job.companies?.name ?? ""}`}
      >
        <Button variant="outline" size="sm" asChild>
          <Link href="/recruiter/jobs">Back to jobs</Link>
        </Button>
      </PageHeader>

      {applicants.length === 0 ? (
        <EmptyState
          title="No applicants yet"
          description="Students see this job only after admin approval; applications appear here."
        />
      ) : (
        <Card>
          <CardHeader>
            <CardDescription>
              Resumes are private: the view link is short-lived and checked against your
              ownership.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Student</TableHead>
                    <TableHead>Branch</TableHead>
                    <TableHead>CGPA</TableHead>
                    <TableHead>Applied</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {applicants.map((applicant) => (
                    <TableRow key={applicant.id}>
                      <TableCell>
                        <p className="font-medium">{applicant.student?.full_name ?? "Unknown"}</p>
                        <p className="text-xs text-muted-foreground">{applicant.student?.email}</p>
                        {applicant.student?.student_profiles?.roll_no ? (
                          <p className="text-xs text-muted-foreground">
                            Roll {applicant.student.student_profiles.roll_no}
                          </p>
                        ) : null}
                      </TableCell>
                      <TableCell>
                        {applicant.student?.student_profiles?.branches
                          ? applicant.student.student_profiles.branches.code ===
                            applicant.student.student_profiles.branches.name
                            ? applicant.student.student_profiles.branches.name
                            : `${applicant.student.student_profiles.branches.code} — ${applicant.student.student_profiles.branches.name}`
                          : "—"}
                      </TableCell>
                      <TableCell>{applicant.student?.student_profiles?.cgpa ?? "—"}</TableCell>
                      <TableCell>{new Date(applicant.applied_at).toLocaleDateString()}</TableCell>
                      <TableCell>
                        <ApplicationStatusBadge status={applicant.status} />
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1.5">
                          <ViewResumeButton
                            applicationId={applicant.id}
                            resumeName={applicant.resumes?.original_name ?? null}
                            disabled={!applicant.resumes}
                          />
                          <Button variant="outline" size="sm" asChild>
                            <Link href={`/recruiter/applications/${applicant.id}/interview`}>
                              Interview
                            </Link>
                          </Button>
                          <ApplicantStatusMenu applicationId={applicant.id} status={applicant.status} />
                        </div>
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
