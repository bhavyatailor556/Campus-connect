import { createClient } from "@/lib/supabase/server";
import type { Tables } from "@/types/database";

/**
 * Admin reads. Admins see all rows (RLS) but never modify job content or
 * application/interview records directly — writes are limited to reviews and
 * content management through the admin actions.
 */

export type AdminUserRow = {
  id: string;
  full_name: string;
  email: string;
  role: string;
  is_active: boolean;
  email_opt_in: boolean;
  created_at: string;
  student_profiles: {
    branch_id: number | null;
    division_id: number | null;
    roll_no: string | null;
    cgpa: number | null;
    branches: { code: string; name: string } | null;
    divisions: { name: string } | null;
  } | null;
  recruiter_profiles: { designation: string | null; companies: { name: string } | null } | null;
};

export async function getAllUsers(roleFilter?: string): Promise<AdminUserRow[]> {
  const supabase = await createClient();
  let query = supabase
    .from("profiles")
    .select(
      "id, full_name, email, role, is_active, email_opt_in, created_at, student_profiles(branch_id, division_id, roll_no, cgpa, branches(code, name), divisions(name)), recruiter_profiles(designation, companies(name))",
    )
    .order("created_at", { ascending: false });
  if (roleFilter === "student" || roleFilter === "recruiter" || roleFilter === "admin") {
    query = query.eq("role", roleFilter);
  }
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as AdminUserRow[];
}

export type AdminJobRow = Tables<"jobs">["Row"] & {
  companies: { name: string } | null;
  posted_by_profile: { full_name: string } | null;
};

export async function getAllJobs(statusFilter?: string): Promise<AdminJobRow[]> {
  const supabase = await createClient();
  let query = supabase
    .from("jobs")
    .select("*, companies(name), posted_by_profile:profiles!jobs_posted_by_fkey(full_name)")
    .order("created_at", { ascending: false });
  if (statusFilter) query = query.eq("status", statusFilter);
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as AdminJobRow[];
}

export type AdminApplicationRow = Tables<"applications">["Row"] & {
  jobs: { id: number; title: string; job_type: string; companies: { name: string } | null } | null;
  student: { id: string; full_name: string; email: string } | null;
};

export async function getAllApplications(statusFilter?: string): Promise<AdminApplicationRow[]> {
  const supabase = await createClient();
  let query = supabase
    .from("applications")
    .select(
      "*, jobs(id, title, job_type, companies(name)), student:profiles!applications_student_id_fkey(id, full_name, email)",
    )
    .order("applied_at", { ascending: false });
  if (statusFilter) query = query.eq("status", statusFilter);
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as AdminApplicationRow[];
}

export async function getAllDrives() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("placement_drives")
    .select("*")
    .order("drive_date", { ascending: false });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function getAllAnnouncements() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("announcements")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function getAllResources() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("resources")
    .select("*, skills(name)")
    .order("category")
    .order("title");
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as (Tables<"resources">["Row"] & { skills: { name: string } | null })[];
}
