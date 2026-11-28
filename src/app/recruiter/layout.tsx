import { requireRole } from "@/lib/auth";
import { AppShell } from "@/components/layout/app-shell";

/**
 * Authenticated recruiter area. force-dynamic: per-request session data only.
 * The layout verifies the recruiter role and provides the shared shell.
 */
export const dynamic = "force-dynamic";

export default async function RecruiterLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireRole("recruiter");
  return (
    <AppShell role="recruiter" fullName={user.fullName} userId={user.id}>
      {children}
    </AppShell>
  );
}
