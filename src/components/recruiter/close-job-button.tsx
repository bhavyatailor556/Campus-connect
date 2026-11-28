"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { closeJobAction } from "@/actions/jobs";
import { toast } from "@/components/shared/toast";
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
import { Button } from "@/components/ui/button";

/** Close a job (terminal in v1): stops new applications immediately. */
export function CloseJobButton({ jobId, status }: { jobId: number; status: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  if (status === "closed") return null;

  function close() {
    const fd = new FormData();
    fd.set("jobId", String(jobId));
    startTransition(async () => {
      const result = await closeJobAction(fd);
      if (result.ok) {
        toast({ title: "Job closed", description: result.message });
        router.refresh();
      } else {
        toast({ title: "Close failed", description: result.message, variant: "destructive" });
      }
    });
  }

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="destructive" size="sm" disabled={pending}>
          Close
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Close this job?</AlertDialogTitle>
          <AlertDialogDescription>
            Applications stop immediately and the job cannot be reopened in this version. Students
            who already applied keep their applications.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={close}>Close job</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
