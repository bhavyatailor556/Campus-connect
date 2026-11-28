import { requireRole } from "@/lib/auth";
import { AppShell } from "@/components/layout/app-shell";

/**
 * Admin area. force-dynamic: per-request session data only. The layout
 * verifies the admin role (accounts are promoted manually by the owner).
 */
export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireRole("admin");
  return (
    <AppShell role="admin" fullName={user.fullName} userId={user.id}>
      {children}
    </AppShell>
  );
}
