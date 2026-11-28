import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { getBranches } from "@/lib/queries/profiles";
import { getDrives } from "@/lib/queries/jobs";
import { getOwnJob, getOwnJobCriteria } from "@/lib/queries/recruiter";
import { JobForm, type JobCriteriaValues, type JobFormValues } from "@/components/jobs/job-form";
import { ErrorState } from "@/components/shared/data-state";
import { PageHeader } from "@/components/layout/page-header";

export const metadata: Metadata = {
  title: "Edit job",
};

export default async function RecruiterEditJobPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireRole("recruiter");
  const { id } = await params;
  const jobId = Number(id);
  if (!Number.isInteger(jobId) || jobId <= 0) notFound();

  const [job, criteria, branches, drives] = await Promise.all([
    getOwnJob(jobId),
    getOwnJobCriteria(jobId),
    getBranches(),
    getDrives(100),
  ]);

  if (!job) {
    return <ErrorState title="Job not found" message="You can only edit your own jobs." />;
  }
  if (job.status === "closed") {
    return <ErrorState title="Job closed" message="Closed jobs cannot be edited." />;
  }

  const values: JobFormValues = {
    title: job.title,
    jobType: job.job_type === "internship" ? "internship" : "full_time",
    description: job.description,
    location: job.location ?? "",
    salaryText: job.salary_text ?? "",
    minCgpa: job.min_cgpa != null ? String(job.min_cgpa) : "",
    deadline: job.deadline ?? "",
    driveId: job.drive_id ?? null,
  };
  const criteriaValues: JobCriteriaValues = criteria;

  return (
    <>
      <PageHeader
        title="Edit job"
        description={`${job.title} · current status: ${job.status}. Content edits of an approved job return it to pending.`}
      />
      <JobForm
        mode="edit"
        jobId={jobId}
        values={values}
        criteria={criteriaValues}
        branches={branches}
        drives={drives.map((drive) => ({ id: drive.id, title: drive.title }))}
      />
    </>
  );
}
