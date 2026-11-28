import type { Metadata } from "next";
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { getBranches } from "@/lib/queries/profiles";
import { getDrives } from "@/lib/queries/jobs";
import { getRecruiterProfileData } from "@/lib/queries/profiles";
import { JobForm, type JobCriteriaValues, type JobFormValues } from "@/components/jobs/job-form";
import { ErrorState } from "@/components/shared/data-state";
import { PageHeader } from "@/components/layout/page-header";

export const metadata: Metadata = {
  title: "Post a job",
};

const emptyValues: JobFormValues = {
  title: "",
  jobType: "full_time",
  description: "",
  location: "",
  salaryText: "",
  minCgpa: "",
  deadline: "",
  driveId: null,
};

const emptyCriteria: JobCriteriaValues = { branchIds: [], skills: [] };

export default async function RecruiterNewJobPage() {
  const user = await requireRole("recruiter");

  const [branches, drives, profileData] = await Promise.all([
    getBranches(),
    getDrives(100),
    getRecruiterProfileData(user.id),
  ]);

  if (!profileData.company) {
    return (
      <>
        <PageHeader title="Post a job" />
        <ErrorState
          title="Company profile required"
          message="Jobs are posted under a company. Create your company profile first."
        >
          <Link href="/recruiter/company" className="text-sm font-medium text-primary hover:underline">
            Create company profile
          </Link>
        </ErrorState>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Post a job"
        description={`Posted under ${profileData.company.name}. An admin approves jobs before students see them.`}
      />
      <JobForm
        mode="create"
        values={emptyValues}
        criteria={emptyCriteria}
        branches={branches}
        drives={drives.map((drive) => ({ id: drive.id, title: drive.title }))}
      />
    </>
  );
}
