"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { GraduationCapIcon, LogOutIcon } from "lucide-react";
import { signOutAction } from "@/actions/auth";
import { getNavItems, type NavItem } from "@/components/layout/nav-items";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Role } from "@/types/app";

function Wordmark() {
  return (
    <Link
      href="/"
      className="flex items-center gap-2 px-2 py-1 text-lg font-bold tracking-tight text-primary"
    >
      <GraduationCapIcon className="size-5" aria-hidden />
      CampusConnect
    </Link>
  );
}

function SidebarNavList({ role, onNavigate }: { role: Role; onNavigate?: () => void }) {
  const pathname = usePathname();
  const items: NavItem[] = getNavItems(role);

  function isActive(href: string): boolean {
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  return (
    <nav aria-label={`${role} navigation`}>
      <ul className="flex flex-col gap-1">
        {items.map((item) => (
          <li key={item.href}>
            <Link
              href={item.href}
              onClick={onNavigate}
              aria-current={isActive(item.href) ? "page" : undefined}
              className={`flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                isActive(item.href)
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              <item.icon className="size-4 shrink-0" aria-hidden />
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function SidebarUser({ role, fullName }: { role: Role; fullName: string }) {
  return (
    <div className="border-t px-3 py-3">
      <p className="truncate text-sm font-medium">{fullName}</p>
      <div className="mt-1.5 flex items-center justify-between gap-2">
        <Badge variant="secondary" className="capitalize">
          {role}
        </Badge>
        <form action={signOutAction}>
          <Button variant="outline" size="sm" type="submit" aria-label="Sign out">
            <LogOutIcon className="size-3.5" aria-hidden />
            Sign out
          </Button>
        </form>
      </div>
    </div>
  );
}

/**
 * Desktop sidebar (hidden below `lg`). The mobile variant renders inside a
 * Sheet owned by AppShell. Presentational: the active role is a prop supplied
 * by the server-verified page, never read from the client session.
 */
export function AppSidebar({ role, fullName }: { role: Role; fullName: string }) {
  return (
    <aside className="hidden w-60 shrink-0 flex-col border-r bg-sidebar lg:flex">
      <div className="border-b px-4 py-4">
        <Wordmark />
      </div>
      <div className="flex-1 overflow-y-auto px-3 py-4">
        <SidebarNavList role={role} />
      </div>
      <SidebarUser role={role} fullName={fullName} />
    </aside>
  );
}

export { SidebarNavList, Wordmark, SidebarUser };
