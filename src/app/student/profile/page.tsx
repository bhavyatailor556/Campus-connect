import type { Metadata } from "next";
import { requireRole } from "@/lib/auth";
import {
  getBranches,
  getDivisions,
  getStudentCertifications,
  getStudentProfileData,
  getStudentResumes,
  getStudentSkills,
} from "@/lib/queries/profiles";
import { CertificationsManager } from "@/components/profile/certifications-manager";
import { ResumeManager } from "@/components/profile/resume-manager";
import { SkillsEditor } from "@/components/profile/skills-editor";
import {
  StudentProfileForm,
  type StudentProfileFormValues,
} from "@/components/profile/student-profile-form";
import { ErrorState } from "@/components/shared/data-state";
import { PageHeader } from "@/components/layout/page-header";

export const metadata: Metadata = {
  title: "My profile",
};

export default async function StudentProfilePage() {
  const user = await requireRole("student");

  let data: Awaited<ReturnType<typeof loadProfileData>>;
  try {
    data = await loadProfileData(user.id);
  } catch (error) {
    return (
      <>
        <PageHeader title="My profile" />
        <ErrorState message={error instanceof Error ? error.message : "Could not load your profile."} />
      </>
    );
  }

  const { profile, studentProfile, skills, resumes, certifications, branches, divisions } = data;
  const values: StudentProfileFormValues = {
    fullName: profile.full_name,
    rollNo: studentProfile?.roll_no ?? "",
    branchId: studentProfile?.branch_id ?? null,
    divisionId: studentProfile?.division_id ?? null,
    cgpa: studentProfile?.cgpa != null ? String(studentProfile.cgpa) : "",
    graduationYear:
      studentProfile?.graduation_year != null ? String(studentProfile.graduation_year) : "",
    tenthPct: studentProfile?.tenth_pct != null ? String(studentProfile.tenth_pct) : "",
    twelfthPct: studentProfile?.twelfth_pct != null ? String(studentProfile.twelfth_pct) : "",
    phone: studentProfile?.phone ?? "",
  };

  return (
    <>
      <PageHeader
        title="My profile"
        description="Your academic details and skills decide which jobs you can apply to."
      />
      <div className="grid gap-6">
        <StudentProfileForm values={values} branches={branches} divisions={divisions} />
        <SkillsEditor initialSkills={skills} />
        <ResumeManager resumes={resumes} />
        <CertificationsManager certifications={certifications} />
      </div>
    </>
  );
}

async function loadProfileData(userId: string) {
  const [profileData, skills, resumes, certifications, branches, divisions] = await Promise.all([
    getStudentProfileData(userId),
    getStudentSkills(userId),
    getStudentResumes(userId),
    getStudentCertifications(userId),
    getBranches(),
    getDivisions(),
  ]);
  return { ...profileData, skills, resumes, certifications, branches, divisions };
}
