import type { Metadata } from "next";
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { getAllUsers } from "@/lib/queries/admin";
import { UserActiveToggle } from "@/components/admin/admin-controls";
import { EmptyState, ErrorState } from "@/components/shared/data-state";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const metadata: Metadata = {
  title: "Users",
};

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ role?: string }>;
}) {
  await requireRole("admin");
  const { role } = await searchParams;

  let users: Awaited<ReturnType<typeof getAllUsers>> = [];
  let loadError: string | null = null;
  try {
    users = await getAllUsers(role);
  } catch (error) {
    loadError = error instanceof Error ? error.message : "Could not load users.";
  }

  const filters = [
    { label: "All", value: undefined },
    { label: "Students", value: "student" },
    { label: "Recruiters", value: "recruiter" },
    { label: "Admins", value: "admin" },
  ];

  return (
    <>
      <PageHeader
        title="Users"
        description="Disable accounts instead of deleting them — history is preserved."
      />

      <div className="mb-4 flex flex-wrap gap-2">
        {filters.map((filter) => (
          <Link
            key={filter.label}
            href={filter.value ? `/admin/users?role=${filter.value}` : "/admin/users"}
            className={`rounded-md border px-3 py-1.5 text-sm ${
              (role ?? undefined) === filter.value
                ? "border-primary bg-primary text-primary-foreground"
                : "hover:bg-muted"
            }`}
          >
            {filter.label}
          </Link>
        ))}
      </div>

      {loadError ? <ErrorState message={loadError} /> : null}

      {!loadError ? (
        users.length === 0 ? (
          <EmptyState title="No users" description="No accounts match this filter." />
        ) : (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{users.length} user{users.length === 1 ? "" : "s"}</CardTitle>
              <CardDescription>
                You cannot disable your own account (enforced by the database function).
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Role</TableHead>
                      <TableHead>Details</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {users.map((user) => (
                      <TableRow key={user.id}>
                        <TableCell className="font-medium">{user.full_name || "—"}</TableCell>
                        <TableCell>{user.email}</TableCell>
                        <TableCell>
                          <Badge variant={user.role === "admin" ? "default" : "secondary"} className="capitalize">
                            {user.role}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {user.role === "student" && user.student_profiles
                            ? [
                                user.student_profiles.roll_no ? `Roll ${user.student_profiles.roll_no}` : null,
                                user.student_profiles.cgpa != null ? `CGPA ${user.student_profiles.cgpa}` : null,
                                user.student_profiles.branches?.name,
                              ]
                                .filter(Boolean)
                                .join(" · ") || "—"
                            : null}
                          {user.role === "recruiter" && user.recruiter_profiles
                            ? [
                                user.recruiter_profiles.designation,
                                user.recruiter_profiles.companies?.name,
                              ]
                                .filter(Boolean)
                                .join(" · ") || "—"
                            : null}
                        </TableCell>
                        <TableCell>
                          <Badge variant={user.is_active ? "secondary" : "destructive"} className="capitalize">
                            {user.is_active ? "Active" : "Disabled"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <UserActiveToggle userId={user.id} isActive={user.is_active} userName={user.full_name || user.email} />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        )
      ) : null}
    </>
  );
}
