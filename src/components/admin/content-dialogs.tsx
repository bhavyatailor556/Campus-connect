"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState } from "react";
import {
  createAnnouncementAction,
  createDriveAction,
  createResourceAction,
  updateAnnouncementAction,
  updateDriveAction,
  updateResourceAction,
} from "@/actions/admin";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PencilIcon, PlusIcon } from "lucide-react";

type DriveValues = {
  id: number;
  title: string;
  drive_date: string | null;
  venue: string | null;
  description: string | null;
};
type AnnouncementValues = { id: number; title: string; body: string; audience: string };
type ResourceValues = {
  id: number;
  title: string;
  category: string;
  url: string;
  description: string | null;
  skill_name: string | null;
};

/** Edit wrappers adapt (formData) actions to the (prev, formData) shape. */
const editDriveWrapped = async (
  _prev: FormResult | null,
  formData: FormData,
): Promise<FormResult> => updateDriveAction(formData);
const editAnnouncementWrapped = async (
  _prev: FormResult | null,
  formData: FormData,
): Promise<FormResult> => updateAnnouncementAction(formData);
const editResourceWrapped = async (
  _prev: FormResult | null,
  formData: FormData,
): Promise<FormResult> => updateResourceAction(formData);

function DialogForm({
  action,
  label,
  children,
  state,
  onCancel,
}: {
  action: (formData: FormData) => void;
  label: string;
  children: React.ReactNode;
  state: FormResult | null;
  onCancel: () => void;
}) {
  return (
    <form action={action} className="grid gap-3" noValidate>
      {children}
      {state && !state.ok ? (
        <p role="alert" className="text-sm text-destructive">
          {state.message}
        </p>
      ) : null}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <SubmitButton label={label} />
      </DialogFooter>
    </form>
  );
}

function useSavedFeedback(state: FormResult | null, setOpen: (open: boolean) => void) {
  const router = useRouter();
  useEffect(() => {
    if (state?.ok) {
      toast({ title: state.message ?? "Saved" });
      setOpen(false);
      router.refresh();
    }
  }, [state, router, setOpen]);
}

export function DriveDialog({ drive }: { drive?: DriveValues }) {
  const isEdit = Boolean(drive);
  const [open, setOpen] = useState(false);
  const [state, formAction] = useActionState<FormResult | null, FormData>(
    isEdit ? editDriveWrapped : createDriveAction,
    null,
  );
  useSavedFeedback(state, setOpen);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant={isEdit ? "outline" : "default"} size={isEdit ? "sm" : "default"}>
          {isEdit ? <PencilIcon className="size-3.5" aria-hidden /> : <PlusIcon className="size-4" aria-hidden />}
          {isEdit ? "Edit" : "New drive"}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit drive" : "Publish a placement drive"}</DialogTitle>
        </DialogHeader>
        <DialogForm
          action={formAction}
          label={isEdit ? "Save changes" : "Publish drive"}
          state={state}
          onCancel={() => setOpen(false)}
        >
          <div className="grid gap-1.5">
            <Label htmlFor="drive-title">Title</Label>
            <Input id="drive-title" name="title" defaultValue={drive?.title ?? ""} required maxLength={150} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="drive-date">Drive date</Label>
            <Input id="drive-date" name="driveDate" type="date" defaultValue={drive?.drive_date ?? ""} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="drive-venue">Venue</Label>
            <Input id="drive-venue" name="venue" defaultValue={drive?.venue ?? ""} maxLength={150} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="drive-description">Description</Label>
            <Textarea
              id="drive-description"
              name="description"
              rows={3}
              defaultValue={drive?.description ?? ""}
              maxLength={2000}
            />
          </div>
        </DialogForm>
      </DialogContent>
    </Dialog>
  );
}

export function AnnouncementDialog({ announcement }: { announcement?: AnnouncementValues }) {
  const isEdit = Boolean(announcement);
  const [open, setOpen] = useState(false);
  const [state, formAction] = useActionState<FormResult | null, FormData>(
    isEdit ? editAnnouncementWrapped : createAnnouncementAction,
    null,
  );
  useSavedFeedback(state, setOpen);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant={isEdit ? "outline" : "default"} size={isEdit ? "sm" : "default"}>
          {isEdit ? <PencilIcon className="size-3.5" aria-hidden /> : <PlusIcon className="size-4" aria-hidden />}
          {isEdit ? "Edit" : "New announcement"}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit announcement" : "Publish an announcement"}</DialogTitle>
          <DialogDescription>
            The chosen audience receives in-app notifications instantly (no email for
            announcements).
          </DialogDescription>
        </DialogHeader>
        <DialogForm
          action={formAction}
          label={isEdit ? "Save changes" : "Publish"}
          state={state}
          onCancel={() => setOpen(false)}
        >
          <div className="grid gap-1.5">
            <Label htmlFor="announcement-title">Title</Label>
            <Input
              id="announcement-title"
              name="title"
              defaultValue={announcement?.title ?? ""}
              required
              maxLength={150}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="announcement-body">Body</Label>
            <Textarea
              id="announcement-body"
              name="body"
              defaultValue={announcement?.body ?? ""}
              required
              rows={5}
              maxLength={5000}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="announcement-audience">Audience</Label>
            <select
              id="announcement-audience"
              name="audience"
              defaultValue={announcement?.audience ?? "all"}
              className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs"
            >
              <option value="all">Everyone</option>
              <option value="students">Students</option>
              <option value="recruiters">Recruiters</option>
            </select>
          </div>
        </DialogForm>
      </DialogContent>
    </Dialog>
  );
}

export function ResourceDialog({ resource }: { resource?: ResourceValues }) {
  const isEdit = Boolean(resource);
  const [open, setOpen] = useState(false);
  const [state, formAction] = useActionState<FormResult | null, FormData>(
    isEdit ? editResourceWrapped : createResourceAction,
    null,
  );
  useSavedFeedback(state, setOpen);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant={isEdit ? "outline" : "default"} size={isEdit ? "sm" : "default"}>
          {isEdit ? <PencilIcon className="size-3.5" aria-hidden /> : <PlusIcon className="size-4" aria-hidden />}
          {isEdit ? "Edit" : "New resource"}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit resource" : "Publish a learning resource"}</DialogTitle>
          <DialogDescription>
            Optionally tag a skill — it appears in that skill&apos;s gap recommendations.
          </DialogDescription>
        </DialogHeader>
        <DialogForm
          action={formAction}
          label={isEdit ? "Save changes" : "Publish resource"}
          state={state}
          onCancel={() => setOpen(false)}
        >
          <div className="grid gap-1.5">
            <Label htmlFor="resource-title">Title</Label>
            <Input id="resource-title" name="title" defaultValue={resource?.title ?? ""} required maxLength={150} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="resource-category">Category</Label>
            <Input
              id="resource-category"
              name="category"
              defaultValue={resource?.category ?? ""}
              required
              maxLength={60}
              placeholder="e.g. Video, Book, Practice"
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="resource-url">URL</Label>
            <Input
              id="resource-url"
              name="url"
              type="url"
              defaultValue={resource?.url ?? ""}
              required
              placeholder="https://"
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="resource-description">Description</Label>
            <Textarea
              id="resource-description"
              name="description"
              rows={2}
              defaultValue={resource?.description ?? ""}
              maxLength={1000}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="resource-skill">Skill tag (optional)</Label>
            <Input id="resource-skill" name="skillName" defaultValue={resource?.skill_name ?? ""} maxLength={50} />
          </div>
        </DialogForm>
      </DialogContent>
    </Dialog>
  );
}
