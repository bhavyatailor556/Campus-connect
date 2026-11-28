"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { reviewJobAction, setUserActiveAction } from "@/actions/admin";
import { toast } from "@/components/shared/toast";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

/** Enable/disable an account (admin_set_user_active; self-toggle rejected by the RPC). */
export function UserActiveToggle({
  userId,
  isActive,
  userName,
}: {
  userId: string;
  isActive: boolean;
  userName: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function set(next: boolean) {
    const fd = new FormData();
    fd.set("userId", userId);
    fd.set("isActive", String(next));
    startTransition(async () => {
      const result = await setUserActiveAction(fd);
      if (result.ok) {
        toast({ title: "Account updated", description: result.message });
        router.refresh();
      } else {
        toast({ title: "Not allowed", description: result.message, variant: "destructive" });
      }
    });
  }

  return isActive ? (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="destructive" size="sm" disabled={pending} aria-label={`Disable account of ${userName}`}>
          Disable
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Disable {userName}&apos;s account?</AlertDialogTitle>
          <AlertDialogDescription>
            The user loses access immediately (sign-in, pages and actions all re-check
            is_active). Their data is kept.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={() => set(false)}>Disable account</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  ) : (
    <Button variant="outline" size="sm" disabled={pending} onClick={() => set(true)} aria-label={`Enable account of ${userName}`}>
      Enable
    </Button>
  );
}

/** Approve or reject a job with an optional review note (admin-only columns). */
export function JobReviewActions({ jobId, status }: { jobId: number; status: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [noteDialogOpen, setNoteDialogOpen] = useState(false);

  function decide(decision: "approved" | "rejected" | "pending", reviewNote: string) {
    const fd = new FormData();
    fd.set("jobId", String(jobId));
    fd.set("decision", decision);
    fd.set("reviewNote", reviewNote);
    startTransition(async () => {
      const result = await reviewJobAction(fd);
      if (result.ok) {
        toast({ title: "Review recorded", description: result.message });
        setNoteDialogOpen(false);
        router.refresh();
      } else {
        toast({ title: "Review failed", description: result.message, variant: "destructive" });
      }
    });
  }

  return (
    <div className="flex justify-end gap-1.5">
      {status !== "approved" ? (
        <Button variant="outline" size="sm" disabled={pending} onClick={() => decide("approved", "")}>
          Approve
        </Button>
      ) : null}
      <Dialog open={noteDialogOpen} onOpenChange={setNoteDialogOpen}>
        <DialogTrigger asChild>
          <Button
            variant={status === "rejected" ? "ghost" : "destructive"}
            size="sm"
            disabled={pending}
          >
            {status === "rejected" ? "Edit note" : "Reject"}
          </Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject with a note</DialogTitle>
            <DialogDescription>
              The recruiter is notified by notification and email. They can edit and resubmit —
              the job then returns to pending.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              const data = new FormData(event.currentTarget);
              decide("rejected", String(data.get("reviewNote") ?? ""));
            }}
            className="grid gap-3"
          >
            <div className="grid gap-1.5">
              <Label htmlFor={`note-${jobId}`}>Review note</Label>
              <Textarea id={`note-${jobId}`} name="reviewNote" rows={3} maxLength={500} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setNoteDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="destructive" disabled={pending}>
                Reject job
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

