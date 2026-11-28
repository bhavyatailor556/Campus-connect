import { createClient } from "@/lib/supabase/server";
import type { Tables } from "@/types/database";

/**
 * Student-facing job reads. Every query runs as the signed-in student (RLS):
 * only approved open jobs (plus already-applied ones) are visible, and the
 * match/eligibility RPCs enforce student-only access.
 */

export type JobMatch = {
  job_id: number;
  title: string;
  company_name: string;
  job_type: string;
  location: string | null;
  salary_text: string | null;
  deadline: string | null;
  match_score: number | null;
  eligible: boolean;
  required_matched: number;
  required_total: number;
  preferred_matched: number;
  preferred_total: number;
};

export async function getStudentJobMatches(): Promise<JobMatch[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("student_job_matches");
  if (error) throw new Error(error.message);
  return (data ?? []) as JobMatch[];
}

export type RecommendedJob = {
  job_id: number;
  title: string;
  company_name: string;
  job_type: string;
  location: string | null;
  salary_text: string | null;
  deadline: string | null;
  match_score: number | null;
};

export async function getRecommendedJobs(): Promise<RecommendedJob[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("recommended_jobs");
  if (error) throw new Error(error.message);
  return (data ?? []) as RecommendedJob[];
}

export type CloseMatch = {
  job_id: number;
  title: string;
  company_name: string;
  deadline: string | null;
  match_score: number | null;
  missing_required_skills: string[] | null;
};

export async function getCloseMatches(): Promise<CloseMatch[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("close_matches");
  if (error) throw new Error(error.message);
  return (data ?? []) as CloseMatch[];
}

export type JobDetail = Tables<"jobs">["Row"] & {
  companies: Pick<Tables<"companies">["Row"], "name" | "website" | "description"> | null;
};

export async function getJobDetail(jobId: number): Promise<JobDetail | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("jobs")
    .select("*, companies(name, website, description)")
    .eq("id", jobId)
    .single();
  if (error) return null; // not visible (RLS) or missing — callers show a friendly state
  return data as unknown as JobDetail;
}

export async function getJobCriteria(jobId: number) {
  const supabase = await createClient();
  const [{ data: branches }, { data: skills }] = await Promise.all([
    supabase.from("job_branches").select("branch_id, branches(code, name)").eq("job_id", jobId),
    supabase.from("job_skills").select("skill_id, is_required, skills(name)").eq("job_id", jobId),
  ]);
  return {
    branches: (branches ?? []).map((b) => {
      const r = b as unknown as { branch_id: number; branches: { code: string; name: string } | null };
      return { id: r.branch_id, code: r.branches?.code ?? "?", name: r.branches?.name ?? "?" };
    }),
    skills: (skills ?? []).map((s) => {
      const r = s as unknown as { skill_id: number; is_required: boolean; skills: { name: string } | null };
      return { id: r.skill_id, isRequired: r.is_required, name: r.skills?.name ?? `#${r.skill_id}` };
    }),
  };
}

export type EligibilityExplanation = {
  account_active: boolean;
  job_open: boolean;
  cgpa_ok: boolean;
  branch_allowed: boolean;
  required_skills_met: boolean;
  missing_required_skills: string[] | null;
  reasons: string[] | null;
};

export async function explainEligibility(jobId: number): Promise<EligibilityExplanation | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("explain_eligibility", { p_job_id: jobId });
  if (error) return null; // e.g. job not visible / not a student
  return (data?.[0] as EligibilityExplanation) ?? null;
}

export type MatchBreakdown = {
  match_score: number | null;
  required_matched: number;
  required_total: number;
  preferred_matched: number;
  preferred_total: number;
};

export async function getJobMatch(jobId: number): Promise<MatchBreakdown | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("job_match", { p_job_id: jobId });
  if (error) return null;
  return (data?.[0] as MatchBreakdown) ?? null;
}

export type SkillGap = { skill_id: number; skill_name: string; is_required: boolean };

export async function getJobSkillGap(jobId: number): Promise<SkillGap[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("job_skill_gap", { p_job_id: jobId });
  if (error) throw new Error(error.message);
  return (data ?? []) as SkillGap[];
}

export type OverallGap = {
  skill_id: number;
  skill_name: string;
  missing_in_jobs: number;
  required_in_jobs: number;
};

export async function getOverallSkillGap(): Promise<OverallGap[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("overall_skill_gap");
  if (error) throw new Error(error.message);
  return (data ?? []) as OverallGap[];
}

export type MyApplication = Tables<"applications">["Row"] & {
  jobs: {
    title: string;
    job_type: string;
    location: string | null;
    deadline: string | null;
    companies: { name: string } | null;
  } | null;
};

export async function getMyApplications(): Promise<MyApplication[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("applications")
    .select(
      "*, jobs(title, job_type, location, deadline, companies(name))",
    )
    .order("applied_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as MyApplication[];
}

export async function getMyApplicationForJob(jobId: number) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("applications")
    .select("id, status, applied_at, resume_id")
    .eq("job_id", jobId)
    .single();
  return data ?? null;
}

export type MyInterview = Tables<"interviews">["Row"] & {
  applications: {
    student_id: string;
    jobs: { title: string; companies: { name: string } | null } | null;
  } | null;
};

export async function getMyInterviews(): Promise<MyInterview[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("interviews")
    .select("*, applications(student_id, jobs(title, companies(name)))")
    .order("scheduled_at", { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as MyInterview[];
}

export type Announcement = Tables<"announcements">["Row"];

export async function getAnnouncements(limit = 20): Promise<Announcement[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("announcements")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  return data ?? [];
}

export type Drive = Tables<"placement_drives">["Row"];

export async function getDrives(limit = 20): Promise<Drive[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("placement_drives")
    .select("*")
    .order("drive_date", { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  return data ?? [];
}

export type Resource = Tables<"resources">["Row"] & {
  skills: { name: string } | null;
};

export async function getResources(category?: string): Promise<Resource[]> {
  const supabase = await createClient();
  let query = supabase.from("resources").select("*, skills(name)").order("category").order("title");
  if (category) query = query.eq("category", category);
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as Resource[];
}
