import type { Metadata } from "next";
import { requireRole } from "@/lib/auth";
import { getMyInterviews } from "@/lib/queries/jobs";
import { EmptyState, ErrorState } from "@/components/shared/data-state";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { CalendarDaysIcon, VideoIcon } from "lucide-react";

export const metadata: Metadata = {
  title: "My interviews",
};

export default async function StudentInterviewsPage() {
  await requireRole("student");

  let interviews;
  let loadError: string | null = null;
  try {
    interviews = await getMyInterviews();
  } catch (error) {
    loadError = error instanceof Error ? error.message : "Could not load interviews.";
  }

  const upcoming = (interviews ?? []).filter(
    (i) => i.status === "scheduled" && new Date(i.scheduled_at) > new Date(),
  );
  const past = (interviews ?? []).filter((i) => !upcoming.includes(i));

  return (
    <>
      <PageHeader
        title="My interviews"
        description="Schedules are set by the recruiter after a shortlist."
      />

      {loadError ? <ErrorState message={loadError} /> : null}

      {!loadError ? (
        <div className="grid gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Upcoming</CardTitle>
            </CardHeader>
            <CardContent>
              {upcoming.length === 0 ? (
                <p className="text-sm text-muted-foreground">No upcoming interviews.</p>
              ) : (
                <ul className="grid gap-3">
                  {upcoming.map((interview) => (
                    <li key={interview.id} className="rounded-md border p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-medium">
                          {interview.applications?.jobs?.title ?? "Interview"}
                        </p>
                        <Badge>Upcoming</Badge>
                      </div>
                      <p className="mt-1 flex items-center gap-2 text-sm text-muted-foreground">
                        <CalendarDaysIcon className="size-4" aria-hidden />
                        {new Date(interview.scheduled_at).toLocaleString()} ·{" "}
                        {interview.mode === "online" ? "Online" : "In person"}
                        {interview.location_or_link ? ` · ${interview.location_or_link}` : ""}
                      </p>
                      {interview.notes ? (
                        <p className="mt-1 text-sm text-muted-foreground">Note: {interview.notes}</p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>History</CardTitle>
              <CardDescription>Cancelled and completed interviews are kept.</CardDescription>
            </CardHeader>
            <CardContent>
              {past.length === 0 ? (
                <EmptyState
                  icon={<VideoIcon className="size-8" aria-hidden />}
                  title="No interview history"
                  description="Past interviews appear here."
                />
              ) : (
                <ul className="grid gap-3">
                  {past.map((interview) => (
                    <li key={interview.id} className="rounded-md border p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-medium">
                          {interview.applications?.jobs?.title ?? "Interview"}
                        </p>
                        <Badge
                          variant={interview.status === "cancelled" ? "destructive" : "secondary"}
                          className="capitalize"
                        >
                          {interview.status}
                        </Badge>
                      </div>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {new Date(interview.scheduled_at).toLocaleString()} ·{" "}
                        {interview.mode === "online" ? "Online" : "In person"}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      ) : null}
    </>
  );
}
