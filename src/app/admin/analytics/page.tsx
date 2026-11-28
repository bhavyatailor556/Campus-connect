import type { Metadata } from "next";
import { requireRole } from "@/lib/auth";
import { getAnalytics } from "@/lib/analytics";
import { AnalyticsCharts } from "@/components/admin/analytics-charts";
import { ErrorState } from "@/components/shared/data-state";
import { PageHeader } from "@/components/layout/page-header";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const metadata: Metadata = {
  title: "Analytics",
};

export default async function AdminAnalyticsPage() {
  await requireRole("admin");

  let analytics: Awaited<ReturnType<typeof getAnalytics>> | null = null;
  let loadError: string | null = null;
  try {
    analytics = await getAnalytics();
  } catch (error) {
    loadError = error instanceof Error ? error.message : "Could not load analytics.";
  }

  return (
    <>
      <PageHeader
        title="Analytics"
        description="Definitions are fixed: placed = selected for at least one full-time job; rate = placed ÷ active students × 100."
      >
        <a
          href="/api/reports?type=placement"
          className="rounded-md border px-3 py-1.5 text-sm hover:bg-muted"
        >
          Branch CSV
        </a>
        <a
          href="/api/reports?type=applications"
          className="rounded-md border px-3 py-1.5 text-sm hover:bg-muted"
        >
          Applications CSV
        </a>
        <a
          href="/api/reports?type=divisions"
          className="rounded-md border px-3 py-1.5 text-sm hover:bg-muted"
        >
          Division CSV
        </a>
      </PageHeader>

      {loadError ? <ErrorState message={loadError} /> : null}

      {!loadError && analytics ? (
        <div className="grid gap-6">
          <AnalyticsCharts analytics={analytics} />

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Branch-wise results</CardTitle>
              <CardDescription>Students, applications and placed students per branch.</CardDescription>
            </CardHeader>
            <CardContent>
              {analytics.branchStats.length === 0 ? (
                <p className="text-sm text-muted-foreground">No student data yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Branch</TableHead>
                        <TableHead>Students</TableHead>
                        <TableHead>Applications</TableHead>
                        <TableHead>Placed</TableHead>
                        <TableHead>Placement rate</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {analytics.branchStats.map((row) => (
                        <TableRow key={row.branch}>
                          <TableCell className="font-medium">{row.branch}</TableCell>
                          <TableCell>{row.students}</TableCell>
                          <TableCell>{row.applications}</TableCell>
                          <TableCell>{row.placed}</TableCell>
                          <TableCell>
                            {row.placementRate === null ? "—" : `${row.placementRate}%`}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Division-wise results</CardTitle>
              <CardDescription>
                Students, applications and placed students per branch-division (e.g. IT-A, IT-B).
              </CardDescription>
            </CardHeader>
            <CardContent>
              {analytics.divisionStats.length === 0 ? (
                <p className="text-sm text-muted-foreground">No student data by division yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Branch</TableHead>
                        <TableHead>Division</TableHead>
                        <TableHead>Students</TableHead>
                        <TableHead>Applications</TableHead>
                        <TableHead>Placed</TableHead>
                        <TableHead>Placement rate</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {analytics.divisionStats.map((row) => (
                        <TableRow key={row.label}>
                          <TableCell className="font-medium">{row.branch}</TableCell>
                          <TableCell>{row.division ?? "—"}</TableCell>
                          <TableCell>{row.students}</TableCell>
                          <TableCell>{row.applications}</TableCell>
                          <TableCell>{row.placed}</TableCell>
                          <TableCell>
                            {row.placementRate === null ? "—" : `${row.placementRate}%`}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      ) : null}
    </>
  );
}
