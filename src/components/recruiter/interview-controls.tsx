"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { cancelInterviewAction, completeInterviewAction, scheduleInterviewAction } from "@/actions/recruiter-applications";
import { toast } from "@/components/shared/toast";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import type { Tables } from "@/types/database";

type Interview = Tables<"interviews">["Row"];

/** Schedule + manage interviews for one application (owner-only RPCs). */
export function InterviewControls({
  applicationId,
  applicationStatus,
  interviews,
}: {
  applicationId: number;
  applicationStatus: string;
  interviews: Interview[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [mode, setMode] = useState<"online" | "in_person">("online");

  const scheduled = interviews.find((interview) => interview.status === "scheduled");
  const canSchedule = applicationStatus === "shortlisted";
  const canComplete = scheduled !== undefined && new Date(scheduled.scheduled_at) <= new Date();

  function run(action: (fd: FormData) => Promise<{ ok: boolean; message?: string }>, fd: FormData, successTitle: string) {
    startTransition(async () => {
      const result = await action(fd);
      if (result.ok) {
        toast({ title: successTitle, description: result.message });
        router.refresh();
      } else {
        toast({ title: "Not allowed", description: result.message, variant: "destructive" });
      }
    });
  }

  function schedule(formData: FormData) {
    formData.set("applicationId", String(applicationId));
    run(scheduleInterviewAction, formData, "Interview scheduled");
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Interviews</CardTitle>
        <CardDescription>
          Scheduling requires a shortlisted application and a future time. Cancelling returns the
          application to shortlisted; the cancelled record is kept and a new interview can be
          scheduled.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-5">
        {interviews.length > 0 ? (
          <ul className="grid gap-2">
            {interviews.map((interview) => (
              <li
                key={interview.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3"
              >
                <div>
                  <p className="text-sm font-medium">
                    {new Date(interview.scheduled_at).toLocaleString()} ·{" "}
                    {interview.mode === "online" ? "Online" : "In person"}
                    {interview.location_or_link ? ` · ${interview.location_or_link}` : ""}
                  </p>
                  {interview.notes ? (
                    <p className="text-xs text-muted-foreground">{interview.notes}</p>
                  ) : null}
                </div>
                <div className="flex items-center gap-2">
                  <Badge
                    variant={
                      interview.status === "cancelled"
                        ? "destructive"
                        : interview.status === "completed"
                          ? "secondary"
                          : "default"
                    }
                    className="capitalize"
                  >
                    {interview.status}
                  </Badge>
                  {interview.status === "scheduled" ? (
                    <>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={pending || !canComplete}
                        title={
                          canComplete
                            ? undefined
                            : "Available at or after the scheduled time"
                        }
                        onClick={() => {
                          const fd = new FormData();
                          fd.set("interviewId", String(interview.id));
                          run(completeInterviewAction, fd, "Interview completed");
                        }}
                      >
                        Mark completed
                      </Button>
                      <Button
                        variant="destructive"
                        size="sm"
                        disabled={pending}
                        onClick={() => {
                          const fd = new FormData();
                          fd.set("interviewId", String(interview.id));
                          run(cancelInterviewAction, fd, "Interview cancelled");
                        }}
                      >
                        Cancel
                      </Button>
                    </>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">No interviews yet.</p>
        )}

        {scheduled ? (
          <p className="text-sm text-muted-foreground">
            One scheduled interview per application — cancel it before scheduling another.
          </p>
        ) : canSchedule ? (
          <form action={schedule} className="grid gap-3 rounded-md border p-4" noValidate>
            <p className="text-sm font-medium">Schedule an interview</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <Label htmlFor="scheduledAt">Date &amp; time (must be in the future)</Label>
                <Input id="scheduledAt" name="scheduledAt" type="datetime-local" required />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="mode">Mode</Label>
                <Select value={mode} onValueChange={(value) => setMode(value as "online" | "in_person")}>
                  <SelectTrigger id="mode" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="online">Online</SelectItem>
                    <SelectItem value="in_person">In person</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-1.5 sm:col-span-2">
                <Label htmlFor="locationOrLink">Location or meeting link</Label>
                <Input id="locationOrLink" name="locationOrLink" maxLength={300} />
              </div>
              <div className="grid gap-1.5 sm:col-span-2">
                <Label htmlFor="notes">Notes for the student (optional)</Label>
                <Textarea id="notes" name="notes" rows={2} maxLength={2000} />
              </div>
            </div>
            <div>
              <Button type="submit" disabled={pending}>
                Schedule interview
              </Button>
            </div>
          </form>
        ) : (
          <p className="text-sm text-muted-foreground">
            Interviews can be scheduled once the application is shortlisted.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
