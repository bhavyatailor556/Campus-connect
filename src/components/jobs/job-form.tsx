"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState } from "react";
import { createJobAction, updateJobAction } from "@/actions/jobs";
import type { FormResult } from "@/actions/types";
import { SubmitButton } from "@/components/auth/login-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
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
import { XIcon } from "lucide-react";
import type { BranchOption } from "@/lib/queries/profiles";

export type JobFormValues = {
  title: string;
  jobType: "full_time" | "internship";
  description: string;
  location: string;
  salaryText: string;
  minCgpa: string;
  deadline: string;
  driveId: number | null;
};

export type JobCriteriaValues = {
  branchIds: number[];
  skills: { name: string; isRequired: boolean }[];
};

type JobFormProps = {
  mode: "create" | "edit";
  jobId?: number;
  values: JobFormValues;
  criteria: JobCriteriaValues;
  branches: BranchOption[];
  drives: { id: number; title: string }[];
};

/**
 * Job content + criteria editor (fully controlled — SSR-safe). Criteria
 * skills are custom: typed by the recruiter, normalised by
 * find_or_create_skills in the database. Editing content of an approved job
 * reverts it to pending (DB trigger).
 */
export function JobForm({ mode, jobId, values, criteria, branches, drives }: JobFormProps) {
  const [state, formAction] = useActionState<FormResult | null, FormData>(
    mode === "create" ? createJobAction : updateJobAction,
    null,
  );
  const router = useRouter();

  const [title, setTitle] = useState(values.title);
  const [jobType, setJobType] = useState<"full_time" | "internship">(values.jobType);
  const [description, setDescription] = useState(values.description);
  const [location, setLocation] = useState(values.location);
  const [salaryText, setSalaryText] = useState(values.salaryText);
  const [minCgpa, setMinCgpa] = useState(values.minCgpa);
  const [deadline, setDeadline] = useState(values.deadline);
  const [driveId, setDriveId] = useState<number | null>(values.driveId);
  const [branchIds, setBranchIds] = useState<number[]>(criteria.branchIds);
  const [skills, setSkills] = useState(criteria.skills);
  const [draftSkill, setDraftSkill] = useState("");
  const [draftRequired, setDraftRequired] = useState(true);

  const content = {
    title,
    jobType,
    description,
    location,
    salaryText,
    minCgpa,
    deadline,
    driveId,
  };

  // Navigate on success (audit F-6: navigation belongs in an effect, not in
  // the render body).
  useEffect(() => {
    if (state?.ok && state.redirectTo) {
      router.push(state.redirectTo);
    }
  }, [state, router]);

  function addSkill() {
    const name = draftSkill.trim();
    if (!name) return;
    if (skills.length >= 40) return;
    if (skills.some((s) => s.name.toLowerCase() === name.toLowerCase())) return;
    setSkills([...skills, { name, isRequired: draftRequired }]);
    setDraftSkill("");
  }

  return (
    <form action={formAction} className="grid gap-6" noValidate>
      {jobId ? <input type="hidden" name="jobId" value={String(jobId)} /> : null}
      <input type="hidden" name="content" value={JSON.stringify(content)} />
      <input
        type="hidden"
        name="criteria"
        value={JSON.stringify({ branchIds, skills })}
      />

      <Card>
        <CardHeader>
          <CardTitle>Job content</CardTitle>
          <CardDescription>
            {mode === "create"
              ? "New jobs are submitted for admin approval (status: pending)."
              : "Editing content of an approved job returns it to pending automatically."}
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          {state && !state.ok ? (
            <p role="alert" className="text-sm text-destructive">
              {state.message}
            </p>
          ) : null}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-1.5 sm:col-span-2">
              <Label htmlFor="title">Job title</Label>
              <Input
                id="title"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                required
                maxLength={150}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="jobType">Job type</Label>
              <Select value={jobType} onValueChange={(value) => setJobType(value as "full_time" | "internship")}>
                <SelectTrigger id="jobType" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="full_time">Full-time</SelectItem>
                  <SelectItem value="internship">Internship</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="driveId">Placement drive (optional)</Label>
              <Select
                value={driveId ? String(driveId) : "none"}
                onValueChange={(value) => setDriveId(value === "none" ? null : Number(value))}
              >
                <SelectTrigger id="driveId" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Not part of a drive</SelectItem>
                  {drives.map((drive) => (
                    <SelectItem key={drive.id} value={String(drive.id)}>
                      {drive.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5 sm:col-span-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                required
                rows={6}
                maxLength={10000}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="location">Location</Label>
              <Input
                id="location"
                value={location}
                onChange={(event) => setLocation(event.target.value)}
                maxLength={120}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="salaryText">Salary / stipend</Label>
              <Input
                id="salaryText"
                value={salaryText}
                onChange={(event) => setSalaryText(event.target.value)}
                maxLength={120}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="minCgpa">Minimum CGPA (optional)</Label>
              <Input
                id="minCgpa"
                type="number"
                step="0.01"
                min="0"
                max="10"
                value={minCgpa}
                onChange={(event) => setMinCgpa(event.target.value)}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="deadline">Application deadline (optional)</Label>
              <Input
                id="deadline"
                type="date"
                value={deadline}
                onChange={(event) => setDeadline(event.target.value)}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Eligibility criteria</CardTitle>
          <CardDescription>
            Empty lists mean no restriction. Required skills must all be present for a student to
            apply; preferred skills only affect the match score.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-5">
          <div>
            <p className="mb-2 text-sm font-medium">Allowed branches</p>
            {branches.length === 0 ? (
              <p className="text-sm text-muted-foreground">No branches configured.</p>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {branches.map((branch) => {
                  const checked = branchIds.includes(branch.id);
                  return (
                    <label
                      key={branch.id}
                      className="flex items-center gap-2 rounded-md border p-2.5 text-sm has-checked:border-primary has-checked:bg-primary/5"
                    >
                      <Checkbox
                        checked={checked}
                        onCheckedChange={(value) => {
                          setBranchIds(
                            value
                              ? [...branchIds, branch.id]
                              : branchIds.filter((id) => id !== branch.id),
                          );
                        }}
                        aria-label={`Allow branch ${branch.name}`}
                      />
                      {branch.code === branch.name ? branch.name : `${branch.code} — ${branch.name}`}
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          <div>
            <p className="mb-2 text-sm font-medium">Skills</p>
            {skills.length > 0 ? (
              <div className="mb-3 flex flex-wrap gap-2">
                {skills.map((skill) => (
                  <Badge
                    key={skill.name.toLowerCase()}
                    variant={skill.isRequired ? "default" : "outline"}
                    className="gap-1 pr-1"
                  >
                    {skill.name}{skill.isRequired ? " · required" : " · preferred"}
                    <button
                      type="button"
                      aria-label={`Remove skill ${skill.name}`}
                      className="rounded p-0.5 hover:bg-muted"
                      onClick={() =>
                        setSkills(skills.filter((s) => s.name.toLowerCase() !== skill.name.toLowerCase()))
                      }
                    >
                      <XIcon className="size-3" aria-hidden />
                    </button>
                  </Badge>
                ))}
              </div>
            ) : (
              <p className="mb-3 text-sm text-muted-foreground">No skills required.</p>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <Input
                value={draftSkill}
                onChange={(event) => setDraftSkill(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    addSkill();
                  }
                }}
                placeholder="Add a skill"
                maxLength={50}
                className="max-w-56"
                aria-label="Skill name"
              />
              <label className="flex items-center gap-2 text-sm">
                <Checkbox
                  checked={draftRequired}
                  onCheckedChange={(value) => setDraftRequired(value === true)}
                />
                Required
              </label>
              <Button type="button" variant="outline" onClick={addSkill}>
                Add skill
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="flex gap-3">
        <SubmitButton label={mode === "create" ? "Submit for approval" : "Save changes"} />
        <Button type="button" variant="outline" onClick={() => router.back()}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
