"use client";

import Link from "next/link";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { useSearchParams } from "next/navigation";
import { signInAction } from "@/actions/auth";
import type { FormResult } from "@/actions/types";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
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
import { ErrorState } from "@/components/shared/data-state";

function FieldError({ messages }: { messages?: string[] }) {
  if (!messages?.length) return null;
  return (
    <p role="alert" className="text-sm text-destructive">
      {messages[0]}
    </p>
  );
}

export function SubmitButton({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" className="w-full" disabled={pending} aria-busy={pending}>
      {pending ? "Working…" : label}
    </Button>
  );
}

function noticeForParams(error: string | null, registered: string | null, confirmed: string | null) {
  if (error === "account-disabled") {
    return (
      <Alert variant="destructive">
        <AlertDescription>Your account is disabled. Contact the placement cell.</AlertDescription>
      </Alert>
    );
  }
  if (error === "confirm-failed") {
    return (
      <Alert variant="destructive">
        <AlertDescription>
          Email confirmation failed or the link has expired. Try signing in, or register again.
        </AlertDescription>
      </Alert>
    );
  }
  if (confirmed === "1") {
    return (
      <Alert>
        <AlertDescription>Email confirmed. You can sign in now.</AlertDescription>
      </Alert>
    );
  }
  if (registered === "1") {
    return (
      <Alert>
        <AlertDescription>
          Account created. Check your email to confirm your address, then sign in here.
        </AlertDescription>
      </Alert>
    );
  }
  return null;
}

export function LoginForm() {
  const [state, formAction] = useActionState<FormResult | null, FormData>(signInAction, null);
  const searchParams = useSearchParams();
  const notice = noticeForParams(
    searchParams.get("error"),
    searchParams.get("registered"),
    searchParams.get("confirmed"),
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Sign in</CardTitle>
        <CardDescription>Use the account you registered with.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        {notice}
        {state && !state.ok && !state.fieldErrors ? (
          <ErrorState title="Sign-in failed" message={state.message} />
        ) : null}

        <form action={formAction} className="grid gap-4" noValidate>
          <div className="grid gap-1.5">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              aria-invalid={Boolean(state && !state.ok && state.fieldErrors?.email)}
            />
            <FieldError messages={state && !state.ok ? state.fieldErrors?.email : undefined} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
            />
            <FieldError messages={state && !state.ok ? state.fieldErrors?.password : undefined} />
          </div>
          {state && !state.ok && state.message && state.fieldErrors ? (
            <p role="alert" className="text-sm text-destructive">
              {state.message}
            </p>
          ) : null}
          <SubmitButton label="Sign in" />
        </form>
      </CardContent>
      <CardFooter className="justify-center text-sm text-muted-foreground">
        New here?{" "}
        <Link href="/register" className="ml-1 font-medium text-primary hover:underline">
          Create an account
        </Link>
      </CardFooter>
    </Card>
  );
}
