import { describe, expect, it } from "vitest";
import { NAV_ITEMS, getNavItems } from "@/components/layout/nav-items";
import { ROLES } from "@/types/app";

describe("navigation configuration", () => {
  it("defines navigation for every role", () => {
    for (const role of ROLES) {
      expect(NAV_ITEMS[role].length).toBeGreaterThan(0);
    }
  });

  it("keeps every route inside its own role prefix", () => {
    for (const [role, items] of Object.entries(NAV_ITEMS)) {
      for (const item of items) {
        expect(item.href.startsWith(`/${role}/`)).toBe(true);
      }
    }
  });

  it("has unique hrefs per role and always includes dashboard and notifications", () => {
    for (const [role, items] of Object.entries(NAV_ITEMS)) {
      const hrefs = items.map((item) => item.href);
      expect(new Set(hrefs).size).toBe(hrefs.length);
      expect(hrefs).toContain(`/${role}/dashboard`);
      expect(hrefs).toContain(`/${role}/notifications`);
    }
  });

  it("gives every item a non-empty label and an icon component", () => {
    for (const items of Object.values(NAV_ITEMS)) {
      for (const item of items) {
        expect(item.label.trim().length).toBeGreaterThan(0);
        // lucide-react exports icon components as forwardRef objects
        expect(item.icon).toBeTruthy();
      }
    }
  });

  it("matches the architecture route list for admin", () => {
    expect(NAV_ITEMS.admin.map((item) => item.href)).toEqual([
      "/admin/dashboard",
      "/admin/users",
      "/admin/jobs",
      "/admin/applications",
      "/admin/drives",
      "/admin/announcements",
      "/admin/resources",
      "/admin/analytics",
      "/admin/notifications",
    ]);
  });

  it("matches the architecture route list for student and recruiter", () => {
    expect(NAV_ITEMS.student.map((item) => item.href)).toEqual([
      "/student/dashboard",
      "/student/jobs",
      "/student/applications",
      "/student/interviews",
      "/student/skill-gaps",
      "/student/preparation",
      "/student/notifications",
      "/student/profile",
    ]);
    expect(NAV_ITEMS.recruiter.map((item) => item.href)).toEqual([
      "/recruiter/dashboard",
      "/recruiter/jobs",
      "/recruiter/company",
      "/recruiter/notifications",
    ]);
  });

  it("returns the role list from getNavItems", () => {
    expect(getNavItems("student")).toBe(NAV_ITEMS.student);
    expect(getNavItems("recruiter")).toBe(NAV_ITEMS.recruiter);
    expect(getNavItems("admin")).toBe(NAV_ITEMS.admin);
  });
});
