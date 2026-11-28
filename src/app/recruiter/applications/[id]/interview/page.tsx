import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { getApplicantDetail } from "@/lib/queries/recruiter";
import { ApplicationStatusBadge } from "@/components/shared/status-badge";
import { ApplicantStatusMenu, ViewResumeButton } from "@/components/recruiter/applicant-controls";
import { InterviewControls } from "@/components/recruiter/interview-controls";
import { ErrorState } from "@/components/shared/data-state";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export const metadata: Metadata = {
  title: "Application review",
};

export default async function RecruiterInterviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireRole("recruiter");
  const { id } = await params;
  const applicationId = Number(id);
  if (!Number.isInteger(applicationId) || applicationId <= 0) notFound();

  const detail = await getApplicantDetail(applicationId);
  if (!detail) {
    return (
      <ErrorState
        title="Application not found"
        message="You can only review applications for your own jobs."
      />
    );
  }

  const { application, job, student, skills, resume, interviews } = detail;
  const studentProfile = student?.student_profiles;

  return (
    <>
      <PageHeader
        title={student?.full_name ?? "Applicant"}
        description={`Application #${application.id} · applied ${new Date(application.applied_at).toLocaleDateString()}${job ? ` · ${job.title}` : ""}`}
      >
        <ApplicationStatusBadge status={application.status} />
      </PageHeader>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Applicant details</CardTitle>
            <CardDescription>
              Visible because the student applied to your job.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 text-sm">
            <dl className="grid grid-cols-[8rem_1fr] gap-y-2">
              <dt className="text-muted-foreground">Email</dt>
              <dd>{student?.email ?? "—"}</dd>
              <dt className="text-muted-foreground">Branch</dt>
              <dd>
                {studentProfile?.branches
                  ? studentProfile.branches.code === studentProfile.branches.name
                    ? studentProfile.branches.name
                    : `${studentProfile.branches.code} — ${studentProfile.branches.name}`
                  : "—"}
              </dd>
              <dt className="text-muted-foreground">Division</dt>
              <dd>{studentProfile?.divisions?.name ?? "—"}</dd>
              <dt className="text-muted-foreground">CGPA</dt>
              <dd>{studentProfile?.cgpa ?? "—"}</dd>
              <dt className="text-muted-foreground">Graduation year</dt>
              <dd>{studentProfile?.graduation_year ?? "—"}</dd>
              <dt className="text-muted-foreground">10th / 12th</dt>
              <dd>
                {studentProfile?.tenth_pct ?? "—"}% / {studentProfile?.twelfth_pct ?? "—"}%
              </dd>
              <dt className="text-muted-foreground">Phone</dt>
              <dd>{studentProfile?.phone ?? "—"}</dd>
            </dl>
            <div>
              <p className="mb-1.5 text-sm font-medium">Declared skills</p>
              {skills.length === 0 ? (
                <p className="text-muted-foreground">None listed</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {skills.map((name) => (
                    <Badge key={name} variant="secondary">
                      {name}
                    </Badge>
                  ))}
                </div>
              )}
            </div>
            <div className="flex flex-wrap gap-2 pt-2">
              <ViewResumeButton
                applicationId={application.id}
                resumeName={resume?.original_name ?? null}
                disabled={!resume}
              />
              {job ? (
                <Button variant="outline" size="sm" asChild>
                  <Link href={`/recruiter/jobs/${job.id}/applicants`}>All applicants</Link>
                </Button>
              ) : null}
              <ApplicantStatusMenu applicationId={application.id} status={application.status} />
            </div>
          </CardContent>
        </Card>

        <InterviewControls
          applicationId={application.id}
          applicationStatus={application.status}
          interviews={interviews}
        />
      </div>
    </>
  );
}
