"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import {
  getApplicantResumeUrlAction,
  updateApplicationStatusAction,
} from "@/actions/recruiter-applications";
import { toast } from "@/components/shared/toast";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ChevronDownIcon, FileTextIcon } from "lucide-react";
import type { ApplicationStatus } from "@/types/app";

/**
 * Approved status transitions, as enforced by update_application_status.
 * Selecting from `interview_scheduled` additionally requires a completed
 * interview (checked by the database function).
 */
const NEXT_STATUSES: Partial<Record<ApplicationStatus, ApplicationStatus[]>> = {
  applied: ["shortlisted", "selected", "rejected"],
  shortlisted: ["selected", "rejected"],
  interview_scheduled: ["selected", "rejected"],
};

export function ApplicantStatusMenu({
  applicationId,
  status,
}: {
  applicationId: number;
  status: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const options = NEXT_STATUSES[status as ApplicationStatus] ?? [];

  if (options.length === 0) {
    return <span className="text-sm text-muted-foreground">Final outcome recorded</span>;
  }

  function move(next: ApplicationStatus) {
    const fd = new FormData();
    fd.set("applicationId", String(applicationId));
    fd.set("status", next);
    startTransition(async () => {
      const result = await updateApplicationStatusAction(fd);
      if (result.ok) {
        toast({ title: "Status updated", description: result.message });
        router.refresh();
      } else {
        toast({ title: "Not allowed", description: result.message, variant: "destructive" });
      }
    });
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" disabled={pending} aria-label="Change application status">
          Change status
          <ChevronDownIcon className="size-4" aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>Move to</DropdownMenuLabel>
        {options.map((option) => (
          <DropdownMenuItem key={option} onClick={() => move(option)} className="capitalize">
            {option.replaceAll("_", " ")}
            {option === "selected" && status === "interview_scheduled" ? " (interview must be completed)" : ""}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem disabled className="text-xs text-muted-foreground">
          Rejections are final
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function ViewResumeButton({
  applicationId,
  resumeName,
  disabled,
}: {
  applicationId: number;
  resumeName?: string | null;
  disabled?: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function open() {
    const fd = new FormData();
    fd.set("applicationId", String(applicationId));
    startTransition(async () => {
      const result = await getApplicantResumeUrlAction(fd);
      if (result.ok && result.redirectTo) {
        window.open(result.redirectTo, "_blank", "noopener,noreferrer");
        router.refresh();
      } else {
        toast({
          title: "Resume unavailable",
          description: result.message,
          variant: "destructive",
        });
      }
    });
  }

  return (
    <Button
      variant="outline"
      size="sm"
      disabled={pending || disabled}
      onClick={open}
      aria-label={resumeName ? `View resume ${resumeName}` : "View resume"}
    >
      <FileTextIcon className="size-3.5" aria-hidden />
      {resumeName ? "Resume" : "No resume"}
    </Button>
  );
}
