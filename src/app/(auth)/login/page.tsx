import { Suspense } from "react";
import { LoginForm } from "@/components/auth/login-form";
import { LoadingState } from "@/components/shared/data-state";

export const metadata = {
  title: "Sign in",
};

/**
 * `useSearchParams` in LoginForm requires a Suspense boundary for static
 * prerendering; the fallback doubles as the loading state.
 */
export default function LoginPage() {
  return (
    <Suspense fallback={<LoadingState label="Loading sign-in…" />}>
      <LoginForm />
    </Suspense>
  );
}
