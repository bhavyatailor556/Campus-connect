import { requireRole } from "@/lib/auth";
import { AppShell } from "@/components/layout/app-shell";

/**
 * Authenticated student area. force-dynamic: every page here is per-request
 * (session + user data) and must never be prerendered at build time.
 * The layout verifies the role once and provides the shared shell.
 */
export const dynamic = "force-dynamic";

export default async function StudentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireRole("student");
  return (
    <AppShell role="student" fullName={user.fullName} userId={user.id}>
      {children}
    </AppShell>
  );
}
