"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState, useTransition } from "react";
import {
  deleteCertificationAction,
  getCertificationViewUrlAction,
  updateCertificationAction,
  uploadCertificationAction,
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
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AwardIcon, PencilIcon, Trash2Icon } from "lucide-react";
import type { Tables } from "@/types/database";

type Certification = Tables<"certifications">["Row"];

function CertFields({
  defaults,
  idPrefix,
}: {
  defaults?: Partial<Pick<Certification, "title" | "issuer" | "issued_on">>;
  idPrefix: string;
}) {
  return (
    <>
      <div className="grid gap-1.5">
        <Label htmlFor={`${idPrefix}-title`}>Title</Label>
        <Input id={`${idPrefix}-title`} name="title" defaultValue={defaults?.title ?? ""} required maxLength={120} />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor={`${idPrefix}-issuer`}>Issuer</Label>
        <Input id={`${idPrefix}-issuer`} name="issuer" defaultValue={defaults?.issuer ?? ""} maxLength={120} />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor={`${idPrefix}-issuedOn`}>Issued on</Label>
        <Input
          id={`${idPrefix}-issuedOn`}
          name="issuedOn"
          type="date"
          defaultValue={defaults?.issued_on ?? ""}
        />
      </div>
    </>
  );
}

function AddCertificationDialog() {
  const [open, setOpen] = useState(false);
  const [state, formAction] = useActionState<FormResult | null, FormData>(
    uploadCertificationAction,
    null,
  );
  const router = useRouter();

  useEffect(() => {
    if (state?.ok) {
      toast({ title: "Certification added" });
      router.refresh();
    }
  }, [state, router]);

  // Close once the action succeeded. Adjusting state during render is the
  // React-endorsed way to react to a completed action result (avoids the
  // setState-in-effect cascade).
  if (state?.ok && open) {
    setOpen(false);
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>Add certification</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add a certification</DialogTitle>
          <DialogDescription>
            File is optional (PDF/PNG/JPEG up to 2 MB) — you can record the details alone.
          </DialogDescription>
        </DialogHeader>
        <form action={formAction} className="grid gap-3" noValidate>
          <CertFields idPrefix="add" />
          <div className="grid gap-1.5">
            <Label htmlFor="add-file">Certificate file (optional)</Label>
            <Input
              id="add-file"
              name="file"
              type="file"
              accept="application/pdf,image/png,image/jpeg"
              aria-invalid={Boolean(state && !state.ok && state.fieldErrors?.file)}
            />
            {state && !state.ok && state.fieldErrors?.file?.length ? (
              <p role="alert" className="text-sm text-destructive">
                {state.fieldErrors.file[0]}
              </p>
            ) : null}
          </div>
          {state && !state.ok && !state.fieldErrors ? (
            <p role="alert" className="text-sm text-destructive">
              {state.message}
            </p>
          ) : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <SubmitButton label="Save certification" />
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function EditCertificationDialog({ cert }: { cert: Certification }) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  function submit(formData: FormData) {
    formData.set("certificationId", String(cert.id));
    startTransition(async () => {
      const result = await updateCertificationAction(formData);
      if (result.ok) {
        toast({ title: "Certification updated" });
        setOpen(false);
        router.refresh();
      } else {
        toast({ title: "Update failed", description: result.message, variant: "destructive" });
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" aria-label={`Edit certification ${cert.title}`}>
          <PencilIcon className="size-3.5" aria-hidden />
          Edit
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit certification</DialogTitle>
        </DialogHeader>
        <form action={submit} className="grid gap-3" noValidate>
          <CertFields defaults={cert} idPrefix="edit" />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              Save changes
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function CertificationsManager({ certifications }: { certifications: Certification[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function view(cert: Certification) {
    const fd = new FormData();
    fd.set("certificationId", String(cert.id));
    startTransition(async () => {
      const result = await getCertificationViewUrlAction(fd);
      if (result.ok && result.redirectTo) {
        window.open(result.redirectTo, "_blank", "noopener,noreferrer");
      } else {
        toast({
          title: "No file attached",
          description: result.ok ? "This certification has no file." : result.message,
          variant: result.ok ? "default" : "destructive",
        });
      }
    });
  }

  function remove(cert: Certification) {
    const fd = new FormData();
    fd.set("certificationId", String(cert.id));
    startTransition(async () => {
      const result = await deleteCertificationAction(fd);
      if (result.ok) {
        toast({ title: "Certification deleted" });
        router.refresh();
      } else {
        toast({ title: "Delete failed", description: result.message, variant: "destructive" });
      }
    });
  }

  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between space-y-0">
        <div>
          <CardTitle>My certifications</CardTitle>
          <CardDescription>Course completions, exam results and achievements.</CardDescription>
        </div>
        <AddCertificationDialog />
      </CardHeader>
      <CardContent>
        {certifications.length === 0 ? (
          <EmptyState
            icon={<AwardIcon className="size-8" aria-hidden />}
            title="No certifications yet"
            description="Add your certifications to strengthen your profile."
          />
        ) : (
          <ul className="grid gap-3">
            {certifications.map((cert) => (
              <li
                key={cert.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-md border p-3"
              >
                <div className="min-w-0">
                  <p className="font-medium">{cert.title}</p>
                  <p className="text-sm text-muted-foreground">
                    {cert.issuer ? `${cert.issuer} · ` : ""}
                    {cert.issued_on ? `Issued ${cert.issued_on}` : "No issue date"}
                    {cert.storage_path ? " · file attached" : ""}
                  </p>
                </div>
                <div className="flex gap-1.5">
                  {cert.storage_path ? (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={pending}
                      onClick={() => view(cert)}
                    >
                      View file
                    </Button>
                  ) : null}
                  <EditCertificationDialog cert={cert} />
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button variant="destructive" size="sm" disabled={pending} aria-label={`Delete ${cert.title}`}>
                        <Trash2Icon className="size-3.5" aria-hidden />
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Delete this certification?</AlertDialogTitle>
                        <AlertDialogDescription>
                          The attached file (if any) is removed from private storage.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction onClick={() => remove(cert)}>Delete</AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
