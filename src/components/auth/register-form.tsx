"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState } from "react";
import { signUpAction } from "@/actions/auth";
import type { FormResult } from "@/actions/types";
import { SubmitButton } from "@/components/auth/login-form";
import { ErrorState } from "@/components/shared/data-state";
import { divisionsForBranch, type DivisionOption } from "@/lib/branch-divisions";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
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

export type BranchOption = { id: number; code: string; name: string };

type RegisterFormProps = {
  branches: BranchOption[];
  divisions: DivisionOption[];
  /** True when the branch list could not be loaded from the database. */
  branchesUnavailable: boolean;
};

function FieldError({ messages }: { messages?: string[] }) {
  if (!messages?.length) return null;
  return (
    <p role="alert" className="text-sm text-destructive">
      {messages[0]}
    </p>
  );
}

/**
 * Public registration: student or recruiter only — an admin option is never
 * offered (and the sign-up trigger rejects any attempt server-side).
 * Students choose their branch AND division here; recruiters do not. The
 * division dropdown lists only divisions of the selected branch and resets
 * when the branch changes.
 */
export function RegisterForm({ branches, divisions, branchesUnavailable }: RegisterFormProps) {
  const [state, formAction] = useActionState<FormResult | null, FormData>(signUpAction, null);
  const [role, setRole] = useState<"student" | "recruiter">("student");
  const [branchId, setBranchId] = useState<number | null>(null);
  const [divisionId, setDivisionId] = useState<number | null>(null);
  const router = useRouter();
  const fieldErrors = state && !state.ok ? state.fieldErrors : undefined;

  useEffect(() => {
    if (state?.ok && state.redirectTo) {
      router.push(state.redirectTo);
    }
  }, [state, router]);

  const divisionOptions = divisionsForBranch(divisions, branchId);

  function selectBranch(value: string) {
    const id = value === "" ? null : Number(value);
    setBranchId(id);
    // Reset the division whenever the branch changes: the previous division
    // may not belong to the new branch.
    setDivisionId(null);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Create your account</CardTitle>
        <CardDescription>
          Register as a student or recruiter. Admin accounts are created by the placement cell
          only.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        {state && !state.ok && !state.fieldErrors ? (
          <ErrorState title="Registration failed" message={state.message} />
        ) : null}

        <form action={formAction} className="grid gap-4" noValidate>
          <fieldset className="grid gap-2">
            <legend className="mb-1 text-sm font-medium">I am registering as</legend>
            <div className="grid grid-cols-2 gap-2">
              <label className="flex cursor-pointer items-center gap-2 rounded-md border p-3 text-sm has-checked:border-primary has-checked:bg-primary/5">
                <input
                  type="radio"
                  name="role"
                  value="student"
                  checked={role === "student"}
                  onChange={() => setRole("student")}
                  className="accent-primary"
                />
                Student
              </label>
              <label className="flex cursor-pointer items-center gap-2 rounded-md border p-3 text-sm has-checked:border-primary has-checked:bg-primary/5">
                <input
                  type="radio"
                  name="role"
                  value="recruiter"
                  checked={role === "recruiter"}
                  onChange={() => setRole("recruiter")}
                  className="accent-primary"
                />
                Recruiter
              </label>
            </div>
            <FieldError messages={fieldErrors?.role} />
          </fieldset>

          <div className="grid gap-1.5">
            <Label htmlFor="fullName">Full name</Label>
            <Input
              id="fullName"
              name="fullName"
              autoComplete="name"
              required
              maxLength={80}
              aria-invalid={Boolean(fieldErrors?.fullName)}
            />
            <FieldError messages={fieldErrors?.fullName} />
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              aria-invalid={Boolean(fieldErrors?.email)}
            />
            <FieldError messages={fieldErrors?.email} />
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              aria-invalid={Boolean(fieldErrors?.password)}
            />
            <p className="text-xs text-muted-foreground">At least 8 characters.</p>
            <FieldError messages={fieldErrors?.password} />
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="confirmPassword">Confirm password</Label>
            <Input
              id="confirmPassword"
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              required
              aria-invalid={Boolean(fieldErrors?.confirmPassword)}
            />
            <FieldError messages={fieldErrors?.confirmPassword} />
          </div>

          {role === "student" ? (
            <>
              <div className="grid gap-1.5">
                <Label htmlFor="branchId">Branch</Label>
                <Select
                  name="branchId"
                  required
                  value={branchId !== null ? String(branchId) : ""}
                  onValueChange={selectBranch}
                >
                  <SelectTrigger
                    id="branchId"
                    className="w-full"
                    aria-invalid={Boolean(fieldErrors?.branchId)}
                  >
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
                {branchesUnavailable ? (
                  <p role="alert" className="text-sm text-destructive">
                    The branch list could not be loaded. Please try again later.
                  </p>
                ) : null}
                <FieldError messages={fieldErrors?.branchId} />
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="divisionId">Division</Label>
                <Select
                  name="divisionId"
                  required
                  disabled={divisionOptions.length === 0}
                  value={divisionId !== null ? String(divisionId) : ""}
                  onValueChange={(value) => setDivisionId(Number(value))}
                >
                  <SelectTrigger
                    id="divisionId"
                    className="w-full"
                    aria-invalid={Boolean(fieldErrors?.divisionId)}
                  >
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
                <p className="text-xs text-muted-foreground">
                  Divisions belong to the selected branch — the list updates when the branch
                  changes.
                </p>
                <FieldError messages={fieldErrors?.divisionId} />
              </div>
            </>
          ) : null}

          {state && !state.ok && state.message && state.fieldErrors ? (
            <p role="alert" className="text-sm text-destructive">
              {state.message}
            </p>
          ) : null}
          <SubmitButton label="Create account" />
        </form>
      </CardContent>
      <CardFooter className="justify-center text-sm text-muted-foreground">
        Already registered?{" "}
        <Link href="/login" className="ml-1 font-medium text-primary hover:underline">
          Sign in
        </Link>
      </CardFooter>
    </Card>
  );
}
