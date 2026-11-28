"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect } from "react";
import { updateRecruiterProfileAction } from "@/actions/profile";
import { saveCompanyAction } from "@/actions/company";
import type { FormResult } from "@/actions/types";
import { SubmitButton } from "@/components/auth/login-form";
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
import { toast } from "@/components/shared/toast";

type CompanyFormProps = {
  fullName: string;
  emailOptIn: boolean;
  designation: string;
  phone: string;
  company: { name: string; website: string; description: string } | null;
};

function FieldError({ messages }: { messages?: string[] }) {
  if (!messages?.length) return null;
  return (
    <p role="alert" className="text-sm text-destructive">
      {messages[0]}
    </p>
  );
}

/** Recruiter contact details + company profile (create or edit). */
export function CompanyForm({
  fullName,
  emailOptIn,
  designation,
  phone,
  company,
}: CompanyFormProps) {
  const [contactState, contactAction] = useActionState<FormResult | null, FormData>(
    updateRecruiterProfileAction,
    null,
  );
  const [companyState, companyAction] = useActionState<FormResult | null, FormData>(
    saveCompanyAction,
    null,
  );
  const router = useRouter();
  const companyFieldErrors = companyState && !companyState.ok ? companyState.fieldErrors : undefined;
  const contactFieldErrors = contactState && !contactState.ok ? contactState.fieldErrors : undefined;

  useEffect(() => {
    if (contactState?.ok) {
      toast({ title: "Contact details saved" });
      router.refresh();
    }
  }, [contactState, router]);

  return (
    <div className="grid gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Contact details</CardTitle>
          <CardDescription>Shown to students you interact with.</CardDescription>
        </CardHeader>
        <CardContent>
          <form action={contactAction} className="grid gap-4" noValidate>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <Label htmlFor="fullName">Full name</Label>
                <Input id="fullName" name="fullName" defaultValue={fullName} required maxLength={80} />
                <FieldError messages={contactFieldErrors?.fullName} />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="designation">Designation</Label>
                <Input id="designation" name="designation" defaultValue={designation} maxLength={80} />
                <FieldError messages={contactFieldErrors?.designation} />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="phone">Phone</Label>
                <Input id="phone" name="phone" type="tel" defaultValue={phone} />
                <FieldError messages={contactFieldErrors?.phone} />
              </div>
              <div className="flex items-center gap-2 pt-6">
                <Checkbox id="emailOptIn" name="emailOptIn" defaultChecked={emailOptIn} />
                <Label htmlFor="emailOptIn" className="font-normal">
                  Email me job approval updates
                </Label>
              </div>
            </div>
            <div>
              <SubmitButton label="Save contact details" />
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{company ? "Company profile" : "Create your company profile"}</CardTitle>
          <CardDescription>
            {company
              ? "Jobs are posted under this company."
              : "Required before posting a job. The company name must be unique."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form action={companyAction} className="grid gap-4" noValidate>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-1.5 sm:col-span-2">
                <Label htmlFor="name">Company name</Label>
                <Input
                  id="name"
                  name="name"
                  defaultValue={company?.name ?? ""}
                  required
                  maxLength={120}
                  aria-invalid={Boolean(companyFieldErrors?.name)}
                />
                <FieldError messages={companyFieldErrors?.name} />
              </div>
              <div className="grid gap-1.5 sm:col-span-2">
                <Label htmlFor="website">Website</Label>
                <Input
                  id="website"
                  name="website"
                  type="url"
                  placeholder="https://company.example"
                  defaultValue={company?.website ?? ""}
                  aria-invalid={Boolean(companyFieldErrors?.website)}
                />
                <FieldError messages={companyFieldErrors?.website} />
              </div>
              <div className="grid gap-1.5 sm:col-span-2">
                <Label htmlFor="description">About the company</Label>
                <textarea
                  id="description"
                  name="description"
                  defaultValue={company?.description ?? ""}
                  rows={4}
                  maxLength={2000}
                  className="flex min-h-16 w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs"
                />
                <FieldError messages={companyFieldErrors?.description} />
              </div>
            </div>
            {companyState && !companyState.ok && !companyState.fieldErrors ? (
              <p role="alert" className="text-sm text-destructive">
                {companyState.message}
              </p>
            ) : null}
            <div>
              <SubmitButton label={company ? "Save company profile" : "Create company"} />
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
