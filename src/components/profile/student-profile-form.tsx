"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState } from "react";
import { updateStudentProfileAction } from "@/actions/profile";
import type { FormResult } from "@/actions/types";
import { SubmitButton } from "@/components/auth/login-form";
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
import { toast } from "@/components/shared/toast";
import {
  divisionsForBranch,
  type BranchOption,
  type DivisionOption,
} from "@/lib/branch-divisions";

export type StudentProfileFormValues = {
  fullName: string;
  rollNo: string;
  branchId: number | null;
  divisionId: number | null;
  cgpa: string;
  graduationYear: string;
  tenthPct: string;
  twelfthPct: string;
  phone: string;
};

function FieldError({ messages }: { messages?: string[] }) {
  if (!messages?.length) return null;
  return (
    <p role="alert" className="text-sm text-destructive">
      {messages[0]}
    </p>
  );
}

export function StudentProfileForm({
  values,
  branches,
  divisions,
}: {
  values: StudentProfileFormValues;
  branches: BranchOption[];
  divisions: DivisionOption[];
}) {
  const [state, formAction] = useActionState<FormResult | null, FormData>(
    updateStudentProfileAction,
    null,
  );
  const router = useRouter();
  const fieldErrors = state && !state.ok ? state.fieldErrors : undefined;
  const [branchId, setBranchId] = useState<number | null>(values.branchId);
  const [divisionId, setDivisionId] = useState<number | null>(values.divisionId);
  const divisionOptions = divisionsForBranch(divisions, branchId);

  useEffect(() => {
    if (state?.ok) {
      toast({ title: "Profile saved", description: state.message });
      router.refresh();
    }
  }, [state, router]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>My details</CardTitle>
        <CardDescription>
          Recruiters use your CGPA, branch and skills for eligibility. Keep them accurate.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form action={formAction} className="grid gap-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="fullName">Full name</Label>
              <Input id="fullName" name="fullName" defaultValue={values.fullName} required maxLength={80} />
              <FieldError messages={fieldErrors?.fullName} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="rollNo">Roll number</Label>
              <Input id="rollNo" name="rollNo" defaultValue={values.rollNo} maxLength={40} />
              <FieldError messages={fieldErrors?.rollNo} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="branchId">Branch</Label>
              <Select
                name="branchId"
                value={branchId !== null ? String(branchId) : ""}
                onValueChange={(value) => {
                  const id = value === "" ? null : Number(value);
                  setBranchId(id);
                  // Reset the division: it may not belong to the new branch.
                  setDivisionId(null);
                }}
              >
                <SelectTrigger id="branchId" className="w-full">
                  <SelectValue placeholder="Choose your branch" />
                </SelectTrigger>
                <SelectContent>
                  {branches.map((branch) => (
                    <SelectItem key={branch.id} value={String(branch.id)}>
                      {branch.code === branch.name ? branch.name : `${branch.code} — ${branch.name}`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldError messages={fieldErrors?.branchId} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="divisionId">Division</Label>
              <Select
                name="divisionId"
                value={divisionId !== null ? String(divisionId) : ""}
                onValueChange={(value) => setDivisionId(Number(value))}
              >
                <SelectTrigger id="divisionId" className="w-full">
                  <SelectValue placeholder="Choose your division" />
                </SelectTrigger>
                <SelectContent>
                  {divisionOptions.map((division) => (
                    <SelectItem key={division.id} value={String(division.id)}>
                      Division {division.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldError messages={fieldErrors?.divisionId} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="cgpa">CGPA (0–10)</Label>
              <Input id="cgpa" name="cgpa" type="number" step="0.01" min="0" max="10" defaultValue={values.cgpa} />
              <FieldError messages={fieldErrors?.cgpa} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="graduationYear">Graduation year</Label>
              <Input
                id="graduationYear"
                name="graduationYear"
                type="number"
                min="1990"
                max="2100"
                defaultValue={values.graduationYear}
              />
              <FieldError messages={fieldErrors?.graduationYear} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="phone">Phone</Label>
              <Input id="phone" name="phone" type="tel" defaultValue={values.phone} />
              <FieldError messages={fieldErrors?.phone} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="tenthPct">10th %</Label>
              <Input id="tenthPct" name="tenthPct" type="number" step="0.01" min="0" max="100" defaultValue={values.tenthPct} />
              <FieldError messages={fieldErrors?.tenthPct} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="twelfthPct">12th %</Label>
              <Input id="twelfthPct" name="twelfthPct" type="number" step="0.01" min="0" max="100" defaultValue={values.twelfthPct} />
              <FieldError messages={fieldErrors?.twelfthPct} />
            </div>
          </div>

          {state && !state.ok && !state.fieldErrors ? (
            <p role="alert" className="text-sm text-destructive">
              {state.message}
            </p>
          ) : null}
          <div>
            <SubmitButton label="Save profile" />
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
