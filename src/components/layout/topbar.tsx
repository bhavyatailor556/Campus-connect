"use client";

import { MenuIcon } from "lucide-react";
import { Wordmark } from "@/components/layout/app-sidebar";
import { NotificationBell } from "@/components/notifications/notification-bell";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Role } from "@/types/app";

type TopbarProps = {
  role: Role;
  fullName: string;
  userId: string;
  onOpenMobileNav: () => void;
};

function initials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).slice(0, 2);
  return parts.map((p) => p.charAt(0).toUpperCase()).join("") || "?";
}

/**
 * Sticky top bar. The mobile nav trigger opens the Sheet owned by AppShell;
 * the wordmark and user summary are shown on small screens where the desktop
 * sidebar is hidden. Presentational — no inert action buttons.
 */
export function Topbar({ role, fullName, userId, onOpenMobileNav }: TopbarProps) {
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b bg-background/95 px-4 backdrop-blur">
      <Button
        variant="outline"
        size="icon"
        className="lg:hidden"
        onClick={onOpenMobileNav}
        aria-label="Open navigation menu"
      >
        <MenuIcon className="size-5" aria-hidden />
      </Button>

      <div className="lg:hidden">
        <Wordmark />
      </div>

      <div className="ml-auto flex items-center gap-3">
        <NotificationBell role={role} userId={userId} />
        <div className="hidden text-right sm:block">
          <p className="max-w-48 truncate text-sm font-medium">{fullName}</p>
          <Badge variant="secondary" className="capitalize">
            {role}
          </Badge>
        </div>
        <Avatar>
          <AvatarFallback aria-hidden>{initials(fullName)}</AvatarFallback>
        </Avatar>
      </div>
    </header>
  );
}
