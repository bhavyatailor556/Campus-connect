import * as React from "react";
import { AlertCircleIcon, LoaderCircleIcon } from "lucide-react";
import { cn } from "cn";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * The three mandatory data-page states (loading, empty, error) required by
 * the design system. All are presentational; callers pass content and, for
 * empty/error, an optional action element (button/link) — no inert buttons.
 */

export function LoadingState({ label = "Loading…" }: { label?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed py-16 text-muted-foreground"
    >
      <LoaderCircleIcon className="size-6 animate-spin" aria-hidden />
      <p className="text-sm">{label}</p>
      <div className="w-full max-w-md space-y-2 px-6">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-3/4" />
      </div>
    </div>
  );
}

type EmptyStateProps = {
  title: string;
  description?: string;
  /** Rendered below the text (e.g. a real button or link) — optional. */
  children?: React.ReactNode;
  icon?: React.ReactNode;
  className?: string;
};

export function EmptyState({ title, description, children, icon, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed py-16 text-center",
        className,
      )}
    >
      {icon ? <div className="text-muted-foreground">{icon}</div> : null}
      <p className="font-medium">{title}</p>
      {description ? (
        <p className="max-w-md text-sm text-muted-foreground">{description}</p>
      ) : null}
      {children ? <div className="mt-3">{children}</div> : null}
    </div>
  );
}

type ErrorStateProps = {
  title?: string;
  message: string;
  /** Rendered below the message (e.g. a retry button wired by the caller). */
  children?: React.ReactNode;
  className?: string;
};

export function ErrorState({
  title = "Something went wrong",
  message,
  children,
  className,
}: ErrorStateProps) {
  return (
    <Alert variant="destructive" className={cn("py-6", className)} role="alert">
      <AlertCircleIcon aria-hidden />
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription>
        <p>{message}</p>
        {children ? <div className="mt-3">{children}</div> : null}
      </AlertDescription>
    </Alert>
  );
}
