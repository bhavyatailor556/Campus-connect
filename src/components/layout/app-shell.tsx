"use client";

import * as React from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { AppSidebar, SidebarNavList, SidebarUser, Wordmark } from "@/components/layout/app-sidebar";
import { Topbar } from "@/components/layout/topbar";
import { Toaster } from "@/components/shared/toast";
import type { Role } from "@/types/app";

type AppShellProps = {
  role: Role;
  fullName: string;
  userId: string;
  children: React.ReactNode;
};

/**
 * The authenticated area's shared layout: desktop sidebar, sticky topbar with
 * a mobile Sheet nav, live notification bell, main content container, and
 * the toast outlet.
 *
 * `role`, `fullName` and `userId` come from the server-verified layout
 * (requireRole) — this shell is presentation only and performs no
 * authorization of its own.
 */
export function AppShell({ role, fullName, userId, children }: AppShellProps) {
  const [mobileNavOpen, setMobileNavOpen] = React.useState(false);

  return (
    <div className="flex min-h-dvh">
      <AppSidebar role={role} fullName={fullName} />

      <div className="flex min-w-0 flex-1 flex-col">
        <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
          <SheetContent side="left" className="flex w-64 flex-col gap-0 p-0">
            <SheetHeader className="border-b px-4 py-4">
              <SheetTitle asChild>
                <div>
                  <Wordmark />
                </div>
              </SheetTitle>
            </SheetHeader>
            <div className="flex-1 overflow-y-auto px-3 py-4">
              <SidebarNavList role={role} onNavigate={() => setMobileNavOpen(false)} />
            </div>
            <SidebarUser role={role} fullName={fullName} />
          </SheetContent>
        </Sheet>

        <Topbar
          role={role}
          fullName={fullName}
          userId={userId}
          onOpenMobileNav={() => setMobileNavOpen(true)}
        />

        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-foreground"
        >
          Skip to content
        </a>

        <main
          id="main-content"
          className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6"
        >
          {children}
        </main>
      </div>

      <Toaster />
    </div>
  );
}
