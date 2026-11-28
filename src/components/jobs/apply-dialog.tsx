"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState } from "react";
import { applyToJobAction } from "@/actions/applications";
import type { FormResult } from "@/actions/types";
import { SubmitButton } from "@/components/auth/login-form";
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
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import type { Tables } from "@/types/database";

type Resume = Pick<Tables<"resumes">["Row"], "id" | "original_name" | "uploaded_at" | "is_active">;

/**
 * Apply through the checked database function. The student picks one of
 * their resumes; the active one is pre-selected. Eligibility itself is
 * re-checked by apply_to_job — the dialog is only the entry point.
 */
export function ApplyDialog({ jobId, resumes }: { jobId: number; resumes: Resume[] }) {
  const [open, setOpen] = useState(false);
  const [state, formAction] = useActionState<FormResult | null, FormData>(applyToJobAction, null);
  const router = useRouter();
  const activeResume = resumes.find((r) => r.is_active) ?? resumes[0];
  const [resumeId, setResumeId] = useState<number | null>(activeResume?.id ?? null);

  useEffect(() => {
    if (state?.ok) {
      toast({ title: "Application submitted", description: state.message });
      router.refresh();
    }
  }, [state, router]);

  // Close once the action succeeded (state adjustment during render).
  if (state?.ok && open) {
    setOpen(false);
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button disabled={resumes.length === 0}>Apply with a resume</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Apply to this job</DialogTitle>
          <DialogDescription>
            Choose which resume to submit. Eligibility is re-checked when you submit.
          </DialogDescription>
        </DialogHeader>
        {resumes.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            You need an active resume first — upload one on your profile page.
          </p>
        ) : (
          <form action={formAction} className="grid gap-4" noValidate>
            <input type="hidden" name="jobId" value={String(jobId)} />
            <input type="hidden" name="resumeId" value={resumeId ?? ""} />
            <RadioGroup
              value={resumeId != null ? String(resumeId) : undefined}
              onValueChange={(value) => setResumeId(Number(value))}
              className="grid gap-2"
            >
              {resumes.map((resume) => (
                <Label
                  key={resume.id}
                  htmlFor={`resume-${resume.id}`}
                  className="flex items-center gap-3 rounded-md border p-3 text-sm font-normal has-checked:border-primary has-checked:bg-primary/5"
                >
                  <RadioGroupItem id={`resume-${resume.id}`} value={String(resume.id)} />
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{resume.original_name}</span>
                    <span className="block text-xs text-muted-foreground">
                      Uploaded {new Date(resume.uploaded_at).toLocaleString()}
                      {resume.is_active ? " · active" : ""}
                    </span>
                  </span>
                </Label>
              ))}
            </RadioGroup>
            {state && !state.ok ? (
              <p role="alert" className="text-sm text-destructive">
                {state.message}
              </p>
            ) : null}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <SubmitButton label="Submit application" />
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
