import * as React from "react";

type PageHeaderProps = {
  title: string;
  description?: string;
  /** Optional right-hand actions (buttons, links) rendered by the caller. */
  children?: React.ReactNode;
};

/** Standard page heading block used by every data page. */
export function PageHeader({ title, description, children }: PageHeaderProps) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        {description ? (
          <p className="mt-1 text-sm text-muted-foreground">{description}</p>
        ) : null}
      </div>
      {children ? <div className="flex items-center gap-2">{children}</div> : null}
    </div>
  );
}
