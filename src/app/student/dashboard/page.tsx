import type { Metadata } from "next";
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import {
  getAnnouncements,
  getCloseMatches,
  getDrives,
  getRecommendedJobs,
} from "@/lib/queries/jobs";
import { getUnreadCount } from "@/lib/queries/profiles";
import { ErrorState } from "@/components/shared/data-state";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { MegaphoneIcon } from "lucide-react";

export const metadata: Metadata = {
  title: "Student dashboard",
};

function formatDate(value: string | null): string {
  return value ? new Date(value).toLocaleDateString() : "—";
}

export default async function StudentDashboardPage() {
  const user = await requireRole("student");

  let recommended: Awaited<ReturnType<typeof getRecommendedJobs>> = [];
  let closeMatches: Awaited<ReturnType<typeof getCloseMatches>> = [];
  let announcements: Awaited<ReturnType<typeof getAnnouncements>> = [];
  let drives: Awaited<ReturnType<typeof getDrives>> = [];
  let unread = 0;
  let loadError: string | null = null;
  try {
    [recommended, closeMatches, announcements, drives, unread] = await Promise.all([
      getRecommendedJobs(),
      getCloseMatches(),
      getAnnouncements(5),
      getDrives(5),
      getUnreadCount(user.id),
    ]);
  } catch (error) {
    loadError = error instanceof Error ? error.message : "Could not load your dashboard.";
  }

  return (
    <>
      <PageHeader
        title={`Welcome, ${user.fullName}`}
        description="Open jobs matched to your skills, plus the latest from the placement cell."
      />

      {loadError ? <ErrorState message={loadError} /> : null}

      {!loadError ? (
        <div className="grid gap-6">
          <Card>
            <CardHeader className="flex-row items-start justify-between space-y-0">
              <div>
                <CardTitle>Recommended jobs</CardTitle>
                <CardDescription>
                  Open, approved jobs you are eligible for — best match first.
                </CardDescription>
              </div>
              <Button variant="outline" size="sm" asChild>
                <Link href="/student/jobs">Browse all jobs</Link>
              </Button>
            </CardHeader>
            <CardContent>
              {recommended.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No eligible jobs right now. Complete your profile and skills, or check close
                  matches below to see what is missing.
                </p>
              ) : (
                <ul className="grid gap-3">
                  {recommended.slice(0, 5).map((job) => (
                    <li key={job.job_id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3">
                      <div className="min-w-0">
                        <Link
                          href={`/student/jobs/${job.job_id}`}
                          className="font-medium hover:underline"
                        >
                          {job.title}
                        </Link>
                        <p className="text-sm text-muted-foreground">
                          {job.company_name} · {job.job_type === "full_time" ? "Full-time" : "Internship"}
                          {job.location ? ` · ${job.location}` : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {job.match_score === null ? (
                          <Badge variant="outline">No skills listed</Badge>
                        ) : (
                          <Badge className="bg-brand-blue text-white">
                            {Math.round(job.match_score)}% match
                          </Badge>
                        )}
                        <span className="text-xs text-muted-foreground">
                          by {formatDate(job.deadline)}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Close matches</CardTitle>
              <CardDescription>
                CGPA and branch fit, but at least one required skill is missing.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {closeMatches.length === 0 ? (
                <p className="text-sm text-muted-foreground">No close matches right now.</p>
              ) : (
                <ul className="grid gap-3">
                  {closeMatches.slice(0, 5).map((job) => (
                    <li key={job.job_id} className="rounded-md border p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Link
                          href={`/student/jobs/${job.job_id}`}
                          className="font-medium hover:underline"
                        >
                          {job.title}
                        </Link>
                        <span className="text-xs text-muted-foreground">{job.company_name}</span>
                      </div>
                      <p className="mt-1 text-sm text-destructive">
                        Missing: {(job.missing_required_skills ?? []).join(", ")}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader className="flex-row items-start justify-between space-y-0">
                <div>
                  <CardTitle>Announcements</CardTitle>
                  <CardDescription>From the placement cell</CardDescription>
                </div>
                <Button variant="ghost" size="sm" asChild>
                  <Link href="/student/preparation">Resources</Link>
                </Button>
              </CardHeader>
              <CardContent>
                {announcements.length === 0 ? (
                  <p className="flex items-center gap-2 text-sm text-muted-foreground">
                    <MegaphoneIcon className="size-4" aria-hidden /> No announcements yet.
                  </p>
                ) : (
                  <ul className="grid gap-3">
                    {announcements.map((a) => (
                      <li key={a.id} className="rounded-md border p-3">
                        <p className="font-medium">{a.title}</p>
                        <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{a.body}</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {new Date(a.created_at).toLocaleString()}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Placement drives</CardTitle>
                <CardDescription>Upcoming and recent drives</CardDescription>
              </CardHeader>
              <CardContent>
                {drives.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No drives published yet.</p>
                ) : (
                  <ul className="grid gap-3">
                    {drives.map((d) => (
                      <li key={d.id} className="rounded-md border p-3">
                        <p className="font-medium">{d.title}</p>
                        <p className="text-sm text-muted-foreground">
                          {formatDate(d.drive_date)}
                          {d.venue ? ` · ${d.venue}` : ""}
                        </p>
                        {d.description ? (
                          <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                            {d.description}
                          </p>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>

          {unread > 0 ? (
            <p className="text-sm text-muted-foreground">
              You have <Link href="/student/notifications" className="font-medium text-primary hover:underline">{unread} unread notification{unread === 1 ? "" : "s"}</Link>.
            </p>
          ) : null}
        </div>
      ) : null}
    </>
  );
}
