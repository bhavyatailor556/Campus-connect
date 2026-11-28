import { createClient } from "@/lib/supabase/server";
import type { Tables } from "@/types/database";
import type { BranchOption, DivisionOption } from "@/lib/branch-divisions";

/**
 * Shared read helpers. All queries run through the server client, so Row
 * Level Security applies as the signed-in user — these helpers never fetch
 * data the caller cannot see, and never use the admin client.
 */

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>;

export type StudentProfileData = {
  profile: Tables<"profiles">["Row"];
  studentProfile: Tables<"student_profiles">["Row"] | null;
};

export async function getStudentProfileData(userId: string): Promise<StudentProfileData> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("*, student_profiles(*)")
    .eq("id", userId)
    .single();
  if (error) throw new Error(error.message);

  const { student_profiles: studentProfile, ...profile } = data as unknown as {
    student_profiles: Tables<"student_profiles">["Row"] | null;
  } & Tables<"profiles">["Row"];
  return { profile, studentProfile: studentProfile ?? null };
}

export type RecruiterProfileData = {
  profile: Tables<"profiles">["Row"];
  recruiterProfile: Tables<"recruiter_profiles">["Row"] | null;
  company: Tables<"companies">["Row"] | null;
};

export async function getRecruiterProfileData(userId: string): Promise<RecruiterProfileData> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("*, recruiter_profiles(*, companies(*))")
    .eq("id", userId)
    .single();
  if (error) throw new Error(error.message);

  const { recruiter_profiles: recruiterProfile, ...profile } = data as unknown as {
    recruiter_profiles:
      | (Tables<"recruiter_profiles">["Row"] & { companies: Tables<"companies">["Row"] | null })
      | null;
  } & Tables<"profiles">["Row"];

  return {
    profile,
    recruiterProfile: recruiterProfile ?? null,
    company: recruiterProfile?.companies ?? null,
  };
}

export type SkillRef = { skillId: number; name: string };

export async function getStudentSkills(userId: string): Promise<SkillRef[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("student_skills")
    .select("skill_id, skills(name)")
    .eq("student_id", userId);
  if (error) throw new Error(error.message);

  return (data ?? []).map((row) => {
    const r = row as unknown as { skill_id: number; skills: { name: string } | null };
    return { skillId: r.skill_id, name: r.skills?.name ?? `#${r.skill_id}` };
  });
}

export async function getStudentResumes(userId: string): Promise<Tables<"resumes">["Row"][]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("resumes")
    .select("*")
    .eq("student_id", userId)
    .order("uploaded_at", { ascending: false });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function getStudentCertifications(
  userId: string,
): Promise<Tables<"certifications">["Row"][]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("certifications")
    .select("*")
    .eq("student_id", userId)
    .order("title");
  if (error) throw new Error(error.message);
  return data ?? [];
}

export type { BranchOption, DivisionOption } from "@/lib/branch-divisions";
export { divisionsForBranch } from "@/lib/branch-divisions";

export async function getBranches(): Promise<BranchOption[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("branches").select("id, code, name").order("code");
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function getDivisions(): Promise<DivisionOption[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("divisions")
    .select("id, branch_id, name")
    .order("name");
  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => ({
    id: row.id,
    branchId: row.branch_id,
    name: row.name,
  }));
}

/**
 * Notifications for the signed-in user (RLS limits to own rows), newest
 * first.
 */
export async function getNotifications(userId: string, limit = 100) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("notifications")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  return (data ?? []) as Tables<"notifications">["Row"][];
}

export async function getUnreadCount(userId: string): Promise<number> {
  const supabase = await createClient();
  const { count, error } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("is_read", false);
  if (error) throw new Error(error.message);
  return count ?? 0;
}

export type { SupabaseServerClient };

