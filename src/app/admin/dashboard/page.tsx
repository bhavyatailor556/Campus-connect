import type { Metadata } from "next";
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { getAnalytics } from "@/lib/analytics";
import { getAllApplications, getAllJobs } from "@/lib/queries/admin";
import { getUnreadCount } from "@/lib/queries/profiles";
import { ErrorState } from "@/components/shared/data-state";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Admin dashboard",
};

export default async function AdminDashboardPage() {
  const user = await requireRole("admin");

  let analytics: Awaited<ReturnType<typeof getAnalytics>> | null = null;
  let jobs: Awaited<ReturnType<typeof getAllJobs>> = [];
  let applications: Awaited<ReturnType<typeof getAllApplications>> = [];
  let unread = 0;
  let loadError: string | null = null;
  try {
    [analytics, jobs, applications, unread] = await Promise.all([
      getAnalytics(),
      getAllJobs(),
      getAllApplications(),
      getUnreadCount(user.id),
    ]);
  } catch (error) {
    loadError = error instanceof Error ? error.message : "Could not load the dashboard.";
  }

  const pendingJobs = (jobs ?? []).filter((job) => job.status === "pending").length;

  return (
    <>
      <PageHeader title="Placement summary" description="Live counts across the platform.">
        <Button variant="outline" size="sm" asChild>
          <Link href="/admin/analytics">Charts &amp; reports</Link>
        </Button>
      </PageHeader>

      {loadError ? <ErrorState message={loadError} /> : null}

      {!loadError && analytics ? (
        <div className="grid gap-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardHeader>
                <CardDescription>Active students</CardDescription>
                <CardTitle className="text-3xl">{analytics.activeStudents}</CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader>
                <CardDescription>Active recruiters</CardDescription>
                <CardTitle className="text-3xl">{analytics.activeRecruiters}</CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader>
                <CardDescription>Applications</CardDescription>
                <CardTitle className="text-3xl">{analytics.totalApplications}</CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader>
                <CardDescription>Jobs awaiting review</CardDescription>
                <CardTitle className="text-3xl">{pendingJobs}</CardTitle>
              </CardHeader>
            </Card>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Card>
              <CardHeader>
                <CardDescription>Placed students</CardDescription>
                <CardTitle className="text-3xl">{analytics.placedStudents}</CardTitle>
                <CardDescription>
                  Distinct students selected for at least one full-time job.
                </CardDescription>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader>
                <CardDescription>Placement rate</CardDescription>
                <CardTitle className="text-3xl">
                  {analytics.placementRate === null ? "—" : `${analytics.placementRate}%`}
                </CardTitle>
                <CardDescription>Placed ÷ active students × 100.</CardDescription>
              </CardHeader>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Applications by status</CardTitle>
            </CardHeader>
            <CardContent>
              {analytics.applicationsByStatus.length === 0 ? (
                <p className="text-sm text-muted-foreground">No applications yet.</p>
              ) : (
                <ul className="grid gap-2">
                  {analytics.applicationsByStatus.map((row) => (
                    <li key={row.status} className="flex items-center justify-between rounded-md border px-3 py-2 text-sm">
                      <span className="capitalize">{row.status.replaceAll("_", " ")}</span>
                      <span className="font-medium">{row.count}</span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <p className="text-sm text-muted-foreground">
            You have{" "}
            <Link href="/admin/notifications" className="font-medium text-primary hover:underline">
              {unread} unread notification{unread === 1 ? "" : "s"}
            </Link>{" "}
            and {applications.length} total application{applications.length === 1 ? "" : "s"} to
            monitor.
          </p>
        </div>
      ) : null}
    </>
  );
}
