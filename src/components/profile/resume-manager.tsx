"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useTransition } from "react";
import {
  deleteResumeAction,
  getResumeViewUrlAction,
  setResumeActiveAction,
  uploadResumeAction,
} from "@/actions/uploads";
import type { FormResult } from "@/actions/types";
import { SubmitButton } from "@/components/auth/login-form";
import { EmptyState } from "@/components/shared/data-state";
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
import { Badge } from "@/components/ui/badge";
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { FileTextIcon } from "lucide-react";
import type { Tables } from "@/types/database";

type Resume = Tables<"resumes">["Row"];

function ResumeRows({ resumes }: { resumes: Resume[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function run(action: (fd: FormData) => Promise<FormResult>, resumeId: number) {
    const fd = new FormData();
    fd.set("resumeId", String(resumeId));
    startTransition(async () => {
      const result = await action(fd);
      if (result.ok) {
        if (result.redirectTo) {
          window.open(result.redirectTo, "_blank", "noopener,noreferrer");
        } else {
          toast({ title: "Done", description: result.message });
        }
        router.refresh();
      } else {
        toast({ title: "Action failed", description: result.message, variant: "destructive" });
      }
    });
  }

  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>File</TableHead>
            <TableHead>Uploaded</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {resumes.map((resume) => (
            <TableRow key={resume.id}>
              <TableCell className="max-w-56 truncate font-medium">
                <span className="inline-flex items-center gap-2">
                  <FileTextIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                  {resume.original_name}
                </span>
              </TableCell>
              <TableCell>{new Date(resume.uploaded_at).toLocaleString()}</TableCell>
              <TableCell>
                {resume.is_active ? (
                  <Badge>Active</Badge>
                ) : (
                  <Badge variant="secondary">Inactive</Badge>
                )}
              </TableCell>
              <TableCell className="text-right">
                <div className="flex justify-end gap-1.5">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={pending}
                    onClick={() => run(getResumeViewUrlAction, resume.id)}
                  >
                    View
                  </Button>
                  {resume.is_active ? (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={pending}
                      onClick={() => {
                        const fd = new FormData();
                        fd.set("resumeId", String(resume.id));
                        fd.set("isActive", "false");
                        startTransition(async () => {
                          const result = await setResumeActiveAction(fd);
                          if (result.ok) {
                            toast({ title: "Resume deactivated" });
                            router.refresh();
                          } else {
                            toast({ title: "Action failed", description: result.message, variant: "destructive" });
                          }
                        });
                      }}
                    >
                      Deactivate
                    </Button>
                  ) : (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={pending}
                      onClick={() => {
                        const fd = new FormData();
                        fd.set("resumeId", String(resume.id));
                        fd.set("isActive", "true");
                        startTransition(async () => {
                          const result = await setResumeActiveAction(fd);
                          if (result.ok) {
                            toast({ title: "Resume activated" });
                            router.refresh();
                          } else {
                            toast({ title: "Action failed", description: result.message, variant: "destructive" });
                          }
                        });
                      }}
                    >
                      Activate
                    </Button>
                  )}
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button variant="destructive" size="sm" disabled={pending}>
                        Delete
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Delete this resume?</AlertDialogTitle>
                        <AlertDialogDescription>
                          The file is removed from private storage. Resumes attached to an
                          application cannot be deleted — deactivate those instead.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction onClick={() => run(deleteResumeAction, resume.id)}>
                          Delete
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

export function ResumeManager({ resumes }: { resumes: Resume[] }) {
  const [state, formAction] = useActionState<FormResult | null, FormData>(uploadResumeAction, null);
  const router = useRouter();

  useEffect(() => {
    if (state?.ok) {
      toast({ title: "Resume uploaded", description: state.message });
      router.refresh();
    }
  }, [state, router]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>My resume</CardTitle>
        <CardDescription>
          PDF only, up to 2 MB. Stored privately — recruiters can see it only after you apply to
          their job. Your applications use the <strong>active</strong> resume.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        <form action={formAction} className="grid gap-2" noValidate>
          <Label htmlFor="resumeFile">Upload a new resume (becomes the active one)</Label>
          <Input
            id="resumeFile"
            name="file"
            type="file"
            accept="application/pdf"
            required
            aria-invalid={Boolean(state && !state.ok && state.fieldErrors?.file)}
          />
          {state && !state.ok && state.fieldErrors?.file?.length ? (
            <p role="alert" className="text-sm text-destructive">
              {state.fieldErrors.file[0]}
            </p>
          ) : null}
          {state && !state.ok && !state.fieldErrors ? (
            <p role="alert" className="text-sm text-destructive">
              {state.message}
            </p>
          ) : null}
          <div>
            <SubmitButton label="Upload resume" />
          </div>
        </form>

        {resumes.length === 0 ? (
          <EmptyState
            icon={<FileTextIcon className="size-8" aria-hidden />}
            title="No resumes yet"
            description="Upload your first resume to start applying."
          />
        ) : (
          <ResumeRows resumes={resumes} />
        )}
      </CardContent>
    </Card>
  );
}
