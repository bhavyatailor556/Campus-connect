import { createClient } from "@/lib/supabase/server";

/**
 * Analytics — exact definitions from the architecture document:
 *   Students, recruiters   : active users in each role
 *   Applications           : rows in `applications`, grouped by status
 *   Placed students        : distinct students selected for at least one
 *                            full-time job
 *   Placement rate         : placed students ÷ active students × 100
 *   Branch-wise results    : students, applications and placed students per
 *                            branch
 *
 * Prototype-scale data is aggregated in TypeScript after RLS-scoped reads;
 * the definitions (not the implementation) are the contract.
 */

/** Placement rate = placed ÷ active students × 100 (1 decimal); null when there are no active students. */
export function computePlacementRate(placed: number, activeStudents: number): number | null {
  if (activeStudents <= 0) return null;
  return Math.round((placed / activeStudents) * 1000) / 10;
}

export type Analytics = {
  activeStudents: number;
  activeRecruiters: number;
  applicationsByStatus: { status: string; count: number }[];
  totalApplications: number;
  placedStudents: number;
  placementRate: number | null;
  branchStats: {
    branch: string;
    students: number;
    applications: number;
    placed: number;
    placementRate: number | null;
  }[];
  divisionStats: {
    branch: string;
    division: string | null;
    label: string;
    students: number;
    applications: number;
    placed: number;
    placementRate: number | null;
  }[];
};

export async function getAnalytics(): Promise<Analytics> {
  const supabase = await createClient();

  const [{ count: activeStudents }, { count: activeRecruiters }] = await Promise.all([
    supabase.from("profiles").select("id", { count: "exact", head: true }).eq("role", "student").eq("is_active", true),
    supabase.from("profiles").select("id", { count: "exact", head: true }).eq("role", "recruiter").eq("is_active", true),
  ]);

  const { data: applications, error: applicationsError } = await supabase
    .from("applications")
    .select("student_id, status, jobs(job_type)");
  if (applicationsError) throw new Error(applicationsError.message);

  const { data: studentBranches, error: studentBranchesError } = await supabase
    .from("student_profiles")
    .select(
      "user_id, branch_id, division_id, branches(code, name), divisions(name), profiles!inner(role, is_active)",
    )
    // Branch results count CURRENT active students only — a user promoted to
    // admin (or disabled) keeps their student_profiles row but must not be
    // counted, matching the "active students" definition above.
    .eq("profiles.role", "student")
    .eq("profiles.is_active", true);
  if (studentBranchesError) throw new Error(studentBranchesError.message);

  const statusCounts = new Map<string, number>();
  for (const row of applications ?? []) {
    statusCounts.set(row.status, (statusCounts.get(row.status) ?? 0) + 1);
  }

  // Placed = distinct students selected for at least one full-time job.
  const placedStudentIds = new Set<string>();
  for (const row of applications ?? []) {
    const jobType = (row.jobs as { job_type?: string } | null)?.job_type;
    if (row.status === "selected" && jobType === "full_time") {
      placedStudentIds.add(row.student_id);
    }
  }

  const activeStudentCount = activeStudents ?? 0;
  const placementRate = computePlacementRate(placedStudentIds.size, activeStudentCount);

  const branchRows = (studentBranches ?? []) as unknown as {
    user_id: string;
    branch_id: number | null;
    division_id: number | null;
    divisions: { name: string } | null;
    branches: { code: string; name: string } | null;
  }[];

  const applicationsByStudent = new Map<string, number>();
  const placedByStudent = new Set<string>(placedStudentIds);
  for (const row of applications ?? []) {
    applicationsByStudent.set(row.student_id, (applicationsByStudent.get(row.student_id) ?? 0) + 1);
  }

  const branchMap = new Map<
    string,
    { code: string; name: string; students: number; applications: number; placed: number }
  >();
  for (const row of branchRows) {
    const key = row.branch_id === null ? "unassigned" : String(row.branch_id);
    const entry =
      branchMap.get(key) ??
      {
        code: row.branches?.code ?? "—",
        name: row.branches?.name ?? "No branch set",
        students: 0,
        applications: 0,
        placed: 0,
      };
    entry.students += 1;
    entry.applications += applicationsByStudent.get(row.user_id) ?? 0;
    if (placedByStudent.has(row.user_id)) entry.placed += 1;
    branchMap.set(key, entry);
  }

  const branchStats = [...branchMap.values()].map((entry) => ({
    branch: entry.code === entry.name ? entry.name : `${entry.code} — ${entry.name}`,
    students: entry.students,
    applications: entry.applications,
    placed: entry.placed,
    placementRate: computePlacementRate(entry.placed, entry.students),
  }));

  // Division-wise results: the same counts broken down by the student's
  // division inside their branch (e.g. IT-A stays distinct from IT-B).
  const divisionMap = new Map<
    string,
    { branchCode: string; divisionName: string | null; students: number; applications: number; placed: number }
  >();
  for (const row of branchRows) {
    const branchKey = row.branch_id === null ? "unassigned" : String(row.branch_id);
    const divisionKey = `${branchKey}:${row.division_id === null ? "none" : row.division_id}`;
    const entry =
      divisionMap.get(divisionKey) ??
      {
        branchCode: row.branches?.code ?? "—",
        divisionName: row.divisions?.name ?? null,
        students: 0,
        applications: 0,
        placed: 0,
      };
    entry.students += 1;
    entry.applications += applicationsByStudent.get(row.user_id) ?? 0;
    if (placedByStudent.has(row.user_id)) entry.placed += 1;
    divisionMap.set(divisionKey, entry);
  }

  const divisionStats = [...divisionMap.values()]
    .map((entry) => ({
      branch: entry.branchCode,
      division: entry.divisionName,
      label: entry.divisionName
        ? `${entry.branchCode}-${entry.divisionName}`
        : `${entry.branchCode} (no division)`,
      students: entry.students,
      applications: entry.applications,
      placed: entry.placed,
      placementRate: computePlacementRate(entry.placed, entry.students),
    }))
    .sort((a, b) => a.label.localeCompare(b.label));

  return {
    activeStudents: activeStudentCount,
    activeRecruiters: activeRecruiters ?? 0,
    applicationsByStatus: [...statusCounts.entries()]
      .map(([status, count]) => ({ status, count }))
      .sort((a, b) => b.count - a.count),
    totalApplications: (applications ?? []).length,
    placedStudents: placedStudentIds.size,
    placementRate,
    branchStats,
    divisionStats,
  };
}

/** RFC-4180-style CSV field escaping: quotes doubled, wrapped when needed. */
export function csvEscape(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  const s = String(value);
  if (/[",\n\r]/.test(s)) {
    return `"${s.replaceAll('"', '""')}"`;
  }
  return s;
}

export function toCsv(header: string[], rows: (string | number | null | undefined)[][]): string {
  const lines = [header, ...rows].map((row) => row.map(csvEscape).join(","));
  return `${lines.join("\r\n")}\r\n`;
}
