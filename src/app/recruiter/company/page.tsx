import type { Metadata } from "next";
import { requireRole } from "@/lib/auth";
import { getRecruiterProfileData } from "@/lib/queries/profiles";
import { CompanyForm } from "@/components/recruiter/company-form";
import { ErrorState } from "@/components/shared/data-state";
import { PageHeader } from "@/components/layout/page-header";

export const metadata: Metadata = {
  title: "Company profile",
};

export default async function RecruiterCompanyPage() {
  const user = await requireRole("recruiter");

  let data: Awaited<ReturnType<typeof getRecruiterProfileData>>;
  try {
    data = await getRecruiterProfileData(user.id);
  } catch (error) {
    return <ErrorState message={error instanceof Error ? error.message : "Could not load your profile."} />;
  }

  const { profile, recruiterProfile, company } = data;

  return (
    <>
      <PageHeader title="Company" description="Your contact details and company profile." />
      <CompanyForm
        fullName={profile.full_name}
        emailOptIn={profile.email_opt_in}
        designation={recruiterProfile?.designation ?? ""}
        phone={recruiterProfile?.phone ?? ""}
        company={
          company
            ? {
                name: company.name,
                website: company.website ?? "",
                description: company.description ?? "",
              }
            : null
        }
      />
    </>
  );
}
