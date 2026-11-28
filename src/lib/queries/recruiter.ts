import { createClient } from "@/lib/supabase/server";
import type { Tables } from "@/types/database";

/**
 * Recruiter reads. RLS limits every query to the recruiter's own jobs and
 * the applicants of those jobs — this file cannot reach other recruiters'
 * data even by accident.
 */

export type OwnJob = Tables<"jobs">["Row"] & {
  companies: { name: string } | null;
};

export async function getOwnJobs(): Promise<OwnJob[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("jobs")
    .select("*, companies(name)")
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as OwnJob[];
}

export async function getOwnJob(jobId: number): Promise<OwnJob | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("jobs")
    .select("*, companies(name, website, description)")
    .eq("id", jobId)
    .single();
  if (error) return null; // not owned or missing (RLS)
  return data as unknown as OwnJob;
}

export type ApplicantRow = {
  id: number;
  status: string;
  applied_at: string;
  updated_at: string;
  resume_id: number | null;
  student: {
    id: string;
    full_name: string;
    email: string;
    student_profiles: {
      roll_no: string | null;
      cgpa: number | null;
      branches: { code: string; name: string } | null;
      divisions: { name: string } | null;
    } | null;
  } | null;
  resumes: { id: number; original_name: string; storage_path: string } | null;
};

export async function getApplicantsForJob(jobId: number): Promise<ApplicantRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("applications")
    .select(
      `id, status, applied_at, updated_at, resume_id,
       student:profiles!applications_student_id_fkey(
         id, full_name, email,
         student_profiles(roll_no, cgpa, branches(code, name), divisions(name))
       ),
       resumes(id, original_name, storage_path)`,
    )
    .eq("job_id", jobId)
    .order("applied_at", { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as ApplicantRow[];
}

export type ApplicantDetail = {
  application: Tables<"applications">["Row"];
  job: OwnJob | null;
  student: {
    id: string;
    full_name: string;
    email: string;
    student_profiles: {
      roll_no: string | null;
      cgpa: number | null;
      graduation_year: number | null;
      tenth_pct: number | null;
      twelfth_pct: number | null;
      phone: string | null;
      branches: { code: string; name: string } | null;
      divisions: { name: string } | null;
    } | null;
  } | null;
  skills: string[];
  resume: { id: number; original_name: string; storage_path: string } | null;
  interviews: Tables<"interviews">["Row"][];
};

/** One applicant for an interview/scheduling view; null when not owned. */
export async function getApplicantDetail(applicationId: number): Promise<ApplicantDetail | null> {
  const supabase = await createClient();
  const { data: application } = await supabase
    .from("applications")
    .select("*")
    .eq("id", applicationId)
    .single();
  if (!application) return null; // RLS: only own-job applications are visible

  const { data: job } = await supabase
    .from("jobs")
    .select("*, companies(name)")
    .eq("id", application.job_id)
    .single();

  const { data: studentRow } = await supabase
    .from("profiles")
    .select(
      "id, full_name, email, student_profiles(roll_no, cgpa, graduation_year, tenth_pct, twelfth_pct, phone, branches(code, name), divisions(name)), student_skills(skills(name))",
    )
    .eq("id", application.student_id)
    .single();

  const { data: resume } = application.resume_id
    ? await supabase
        .from("resumes")
        .select("id, original_name, storage_path")
        .eq("id", application.resume_id)
        .single()
    : { data: null };

  const { data: interviews } = await supabase
    .from("interviews")
    .select("*")
    .eq("application_id", applicationId)
    .order("scheduled_at", { ascending: false });

  const student = (studentRow ?? null) as unknown as ApplicantDetail["student"] & {
    student_skills: { skills: { name: string } | null }[] | null;
  } | null;

  return {
    application,
    job: (job ?? null) as unknown as OwnJob | null,
    student: student
      ? {
          id: student.id,
          full_name: student.full_name,
          email: student.email,
          student_profiles: student.student_profiles ?? null,
        }
      : null,
    skills: (student?.student_skills ?? [])
      .map((row) => row.skills?.name)
      .filter((name): name is string => Boolean(name)),
    resume: resume
      ? (resume as unknown as { id: number; original_name: string; storage_path: string })
      : null,
    interviews: interviews ?? [],
  };
}

export async function getOwnJobCriteria(jobId: number) {
  const supabase = await createClient();
  const [{ data: branches }, { data: skills }] = await Promise.all([
    supabase.from("job_branches").select("branch_id").eq("job_id", jobId),
    supabase.from("job_skills").select("skill_id, is_required, skills(name)").eq("job_id", jobId),
  ]);
  return {
    branchIds: (branches ?? []).map((b) => (b as unknown as { branch_id: number }).branch_id),
    skills: (skills ?? []).map((s) => {
      const r = s as unknown as { skill_id: number; is_required: boolean; skills: { name: string } | null };
      return { name: r.skills?.name ?? `#${r.skill_id}`, isRequired: r.is_required };
    }),
  };
}
