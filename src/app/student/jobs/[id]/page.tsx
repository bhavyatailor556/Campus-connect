import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import {
  explainEligibility,
  getJobCriteria,
  getJobDetail,
  getJobMatch,
  getJobSkillGap,
  getMyApplicationForJob,
  type SkillGap,
} from "@/lib/queries/jobs";
import { getStudentResumes } from "@/lib/queries/profiles";
import { ApplyDialog } from "@/components/jobs/apply-dialog";
import { MatchScore } from "@/components/jobs/job-match-card";
import { ApplicationStatusBadge } from "@/components/shared/status-badge";
import { ErrorState } from "@/components/shared/data-state";
import { PageHeader } from "@/components/layout/page-header";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { InfoIcon } from "lucide-react";

export const metadata: Metadata = {
  title: "Job details",
};

export default async function StudentJobDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireRole("student");
  const { id } = await params;
  const jobId = Number(id);
  if (!Number.isInteger(jobId) || jobId <= 0) notFound();

  let detail: Awaited<ReturnType<typeof loadDetail>>;
  try {
    detail = await loadDetail(user.id, jobId);
  } catch (error) {
    return <ErrorState message={error instanceof Error ? error.message : "Could not load this job."} />;
  }

  const { job, criteria, explanation, match, gaps, resumes, application } = detail;
  if (!job) {
    return (
      <ErrorState
        title="Job not found"
        message="This job does not exist or is not visible to you (only approved, open jobs — and jobs you applied to — are listed)."
      />
    );
  }

  const canApply =
    explanation !== null &&
    explanation.account_active &&
    explanation.job_open &&
    explanation.cgpa_ok &&
    explanation.branch_allowed &&
    explanation.required_skills_met &&
    application === null;

  return (
    <>
      <PageHeader
        title={job.title}
        description={`${job.companies?.name ?? "Company"} · ${job.job_type === "full_time" ? "Full-time" : "Internship"}${job.location ? ` · ${job.location}` : ""}${job.salary_text ? ` · ${job.salary_text}` : ""}`}
      >
        <MatchScore score={match?.match_score ?? null} />
      </PageHeader>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="grid gap-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Job description</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="whitespace-pre-line text-sm">{job.description}</p>
              <dl className="mt-4 grid gap-2 text-sm text-muted-foreground sm:grid-cols-2">
                <div>
                  <dt className="font-medium text-foreground">Application deadline</dt>
                  <dd>{job.deadline ? new Date(`${job.deadline}T23:59:59`).toLocaleDateString() : "No deadline"}</dd>
                </div>
                <div>
                  <dt className="font-medium text-foreground">Minimum CGPA</dt>
                  <dd>{job.min_cgpa != null ? job.min_cgpa : "No requirement"}</dd>
                </div>
                <div>
                  <dt className="font-medium text-foreground">Company website</dt>
                  <dd>
                    {job.companies?.website ? (
                      <a
                        href={job.companies.website}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-primary hover:underline"
                      >
                        {job.companies.website}
                      </a>
                    ) : (
                      "—"
                    )}
                  </dd>
                </div>
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Criteria</CardTitle>
              <CardDescription>
                Empty branch or skill lists mean no restriction.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4">
              <div>
                <p className="mb-2 text-sm font-medium">Allowed branches</p>
                {criteria.branches.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Any branch</p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {criteria.branches.map((b) => (
                      <Badge key={b.id} variant="secondary">
                        {b.code === b.name ? b.name : `${b.code} — ${b.name}`}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>
              <div>
                <p className="mb-2 text-sm font-medium">Skills</p>
                {criteria.skills.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No listed skills</p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {criteria.skills.map((s) => (
                      <Badge key={s.id} variant={s.isRequired ? "default" : "outline"}>
                        {s.name}{s.isRequired ? " (required)" : " (preferred)"}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {gaps.length > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle>Your skill gap for this job</CardTitle>
                <CardDescription>Skills the job lists that you have not added.</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-1.5">
                {gaps.map((gap) => (
                  <p key={gap.skill_id} className="text-sm">
                    <span className={gap.is_required ? "font-medium text-destructive" : ""}>
                      {gap.skill_name}
                    </span>
                    {gap.is_required ? " — required" : " — preferred"}
                  </p>
                ))}
              </CardContent>
            </Card>
          ) : null}
        </div>

        <div className="grid gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Your eligibility</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3">
              {application ? (
                <div className="rounded-md border p-3">
                  <p className="text-sm font-medium">You applied to this job.</p>
                  <div className="mt-2">
                    <ApplicationStatusBadge status={application.status} />
                  </div>
                  <Link
                    href="/student/applications"
                    className="mt-2 inline-block text-sm text-primary hover:underline"
                  >
                    Track application
                  </Link>
                </div>
              ) : null}

              {explanation ? (
                <ul className="grid gap-1.5 text-sm">
                  <li>✅ Active account</li>
                  <li>{explanation.job_open ? "✅" : "❌"} Job open for applications</li>
                  <li>{explanation.cgpa_ok ? "✅" : "❌"} CGPA requirement</li>
                  <li>{explanation.branch_allowed ? "✅" : "❌"} Branch allowed</li>
                  <li>{explanation.required_skills_met ? "✅" : "❌"} Required skills</li>
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Eligibility details are unavailable.
                </p>
              )}

              {explanation && (explanation.reasons ?? []).length > 0 ? (
                <Alert variant="destructive">
                  <AlertTitle>Not eligible yet</AlertTitle>
                  <AlertDescription>
                    <ul className="list-disc pl-4">
                      {(explanation.reasons ?? []).map((reason) => (
                        <li key={reason}>{reason}</li>
                      ))}
                    </ul>
                  </AlertDescription>
                </Alert>
              ) : null}

              {application === null ? (
                canApply ? (
                  resumes.length > 0 ? (
                    <ApplyDialog jobId={jobId} resumes={resumes} />
                  ) : (
                    <Alert>
                      <InfoIcon aria-hidden />
                      <AlertTitle>No resume</AlertTitle>
                      <AlertDescription>
                        Upload a resume on your{" "}
                        <Link href="/student/profile" className="font-medium underline">
                          profile page
                        </Link>{" "}
                        to apply.
                      </AlertDescription>
                    </Alert>
                  )
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Ineligible applications are rejected by the database — fix the reasons above
                    first.
                  </p>
                )
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">About the score</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                The match score is a fixed formula: required skills weigh double compared to
                preferred ones. It measures overlap with your self-declared skills — it is{" "}
                <strong>not</strong> a prediction of selection.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}

async function loadDetail(userId: string, jobId: number) {
  const [job, criteria, explanation, match, gaps, resumes, application] = await Promise.all([
    getJobDetail(jobId),
    getJobCriteria(jobId),
    explainEligibility(jobId),
    getJobMatch(jobId),
    getJobSkillGap(jobId).catch(() => [] as SkillGap[]),
    getStudentResumes(userId),
    getMyApplicationForJob(jobId),
  ]);
  return { job, criteria, explanation, match, gaps, resumes, application };
}
