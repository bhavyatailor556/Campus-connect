import {
  BarChart3Icon,
  BellIcon,
  BookOpenIcon,
  BriefcaseIcon,
  Building2Icon,
  CalendarDaysIcon,
  ClipboardListIcon,
  FileTextIcon,
  GraduationCapIcon,
  LayoutDashboardIcon,
  MegaphoneIcon,
  UserIcon,
  UsersIcon,
  type LucideIcon,
} from "lucide-react";
import type { Role } from "@/types/app";

/**
 * Role-aware navigation configuration.
 *
 * Routes mirror docs/CampusConnect-System-Architecture.md. Every href is
 * prefixed with the role segment; pages still verify the role server-side
 * (requireRole) — this config is presentation, not authorization.
 */
export type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
};

export const NAV_ITEMS: Record<Role, NavItem[]> = {
  student: [
    { label: "Dashboard", href: "/student/dashboard", icon: LayoutDashboardIcon },
    { label: "Jobs", href: "/student/jobs", icon: BriefcaseIcon },
    { label: "Applications", href: "/student/applications", icon: FileTextIcon },
    { label: "Interviews", href: "/student/interviews", icon: CalendarDaysIcon },
    { label: "Skill gaps", href: "/student/skill-gaps", icon: GraduationCapIcon },
    { label: "Preparation", href: "/student/preparation", icon: BookOpenIcon },
    { label: "Notifications", href: "/student/notifications", icon: BellIcon },
    { label: "Profile", href: "/student/profile", icon: UserIcon },
  ],
  recruiter: [
    { label: "Dashboard", href: "/recruiter/dashboard", icon: LayoutDashboardIcon },
    { label: "Jobs", href: "/recruiter/jobs", icon: BriefcaseIcon },
    { label: "Company", href: "/recruiter/company", icon: Building2Icon },
    { label: "Notifications", href: "/recruiter/notifications", icon: BellIcon },
  ],
  admin: [
    { label: "Dashboard", href: "/admin/dashboard", icon: LayoutDashboardIcon },
    { label: "Users", href: "/admin/users", icon: UsersIcon },
    { label: "Job review", href: "/admin/jobs", icon: ClipboardListIcon },
    { label: "Applications", href: "/admin/applications", icon: FileTextIcon },
    { label: "Drives", href: "/admin/drives", icon: CalendarDaysIcon },
    { label: "Announcements", href: "/admin/announcements", icon: MegaphoneIcon },
    { label: "Resources", href: "/admin/resources", icon: BookOpenIcon },
    { label: "Analytics", href: "/admin/analytics", icon: BarChart3Icon },
    { label: "Notifications", href: "/admin/notifications", icon: BellIcon },
  ],
};

export function getNavItems(role: Role): NavItem[] {
  return NAV_ITEMS[role];
}
