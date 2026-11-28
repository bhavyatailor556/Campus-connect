import { NextResponse, type NextRequest } from "next/server";
import { checkRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getAnalytics, toCsv } from "@/lib/analytics";

/**
 * Admin-only CSV export. Authorization is checked here (the proxy 401 only
 * covers unauthenticated requests); non-admins receive 403.
 *
 * GET /api/reports?type=applications|placement
 */
export async function GET(request: NextRequest) {
  const auth = await checkRole("admin");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.message }, { status: auth.code === "CC003" ? 401 : 403 });
  }

  const { searchParams } = new URL(request.url);
  const typeParam = searchParams.get("type");
  const type =
    typeParam === "placement" || typeParam === "divisions" ? typeParam : "applications";

  let csv: string;
  let filename: string;

  if (type === "placement") {
    const analytics = await getAnalytics();
    csv = toCsv(
      ["branch", "students", "applications", "placed", "placement_rate_pct"],
      analytics.branchStats.map((row) => [
        row.branch,
        row.students,
        row.applications,
        row.placed,
        row.placementRate ?? "",
      ]),
    );
    filename = "placement-by-branch.csv";
  } else if (type === "divisions") {
    const analytics = await getAnalytics();
    csv = toCsv(
      ["branch", "division", "students", "applications", "placed", "placement_rate_pct"],
      analytics.divisionStats.map((row) => [
        row.branch,
        row.division ?? "",
        row.students,
        row.applications,
        row.placed,
        row.placementRate ?? "",
      ]),
    );
    filename = "placement-by-division.csv";
  } else {
    const rows = await loadApplicationRows(await createClient());
    csv = toCsv(
      [
        "application_id",
        "student_name",
        "student_email",
        "roll_no",
        "branch",
        "job_id",
        "job_title",
        "company",
        "job_type",
        "status",
        "applied_at",
        "updated_at",
      ],
      rows,
    );
    filename = "applications.csv";
  }

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}

async function loadApplicationRows(supabase: Awaited<ReturnType<typeof createClient>>) {
  const { data, error } = await supabase
    .from("applications")
    .select(
      "id, status, applied_at, updated_at, jobs(id, title, job_type, companies(name)), student:profiles!applications_student_id_fkey(full_name, email, student_profiles(roll_no, branches(code, name)))",
    )
    .order("applied_at", { ascending: false });
  if (error) throw new Error(error.message);

  return (data ?? []).map((row) => {
    const r = row as unknown as {
      id: number;
      status: string;
      applied_at: string;
      updated_at: string;
      jobs: { id: number; title: string; job_type: string; companies: { name: string } | null } | null;
      student: {
        full_name: string;
        email: string;
        student_profiles: {
          roll_no: string | null;
          branches: { code: string; name: string } | null;
        } | null;
      } | null;
    };
    const branch = r.student?.student_profiles?.branches;
    return [
      r.id,
      r.student?.full_name ?? "",
      r.student?.email ?? "",
      r.student?.student_profiles?.roll_no ?? "",
      branch ? (branch.code === branch.name ? branch.name : `${branch.code} — ${branch.name}`) : "",
      r.jobs?.id ?? "",
      r.jobs?.title ?? "",
      r.jobs?.companies?.name ?? "",
      r.jobs?.job_type ?? "",
      r.status,
      r.applied_at,
      r.updated_at,
    ];
  });
}

