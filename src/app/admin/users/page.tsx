import type { Metadata } from "next";
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { getAllUsers } from "@/lib/queries/admin";
import {
  divisionsForBranch,
  getBranches,
  getDivisions,
  type BranchOption,
  type DivisionOption,
} from "@/lib/queries/profiles";
import { UserActiveToggle } from "@/components/admin/admin-controls";
import { EmptyState, ErrorState } from "@/components/shared/data-state";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
  searchParams: Promise<{ role?: string; branch?: string; division?: string }>;
}) {
  await requireRole("admin");
  const params = await searchParams;
  const role = params.role;
  const branchFilter = params.branch ? Number(params.branch) : null;
  const divisionFilter = params.division ? Number(params.division) : null;

  let users: Awaited<ReturnType<typeof getAllUsers>> = [];
  let branches: BranchOption[] = [];
  let divisions: DivisionOption[] = [];
  let loadError: string | null = null;
  try {
    [users, branches, divisions] = await Promise.all([getAllUsers(role), getBranches(), getDivisions()]);
  } catch (error) {
    loadError = error instanceof Error ? error.message : "Could not load users.";
  }

  // Branch and division filters apply to student accounts (recruiter and
  // admin accounts carry no academic profile).
  const filteredUsers = users.filter((user) => {
    if (branchFilter === null && divisionFilter === null) return true;
    if (user.role !== "student" || !user.student_profiles) return false;
    if (branchFilter !== null && user.student_profiles.branch_id !== branchFilter) {
      return false;
    }
    if (divisionFilter !== null && user.student_profiles.division_id !== divisionFilter) {
      return false;
    }
    return true;
  });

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
        filteredUsers.length === 0 ? (
          <EmptyState title="No users" description="No accounts match this filter." />
        ) : (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                {filteredUsers.length} user{filteredUsers.length === 1 ? "" : "s"}
              </CardTitle>
              <CardDescription>
                You cannot disable your own account (enforced by the database function).
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form method="get" className="mb-4 flex flex-wrap items-end gap-3">
                {role ? <input type="hidden" name="role" value={role} /> : null}
                <div className="grid gap-1.5">
                  <Label htmlFor="filterBranch">Branch filter</Label>
                  <Select name="branch" defaultValue={params.branch ?? ""}>
                    <SelectTrigger id="filterBranch" className="w-48">
                      <SelectValue placeholder="All branches" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="">All branches</SelectItem>
                      {branches.map((branch) => (
                        <SelectItem key={branch.id} value={String(branch.id)}>
                          {branch.code === branch.name ? branch.name : branch.code}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="filterDivision">Division filter</Label>
                  <Select name="division" defaultValue={params.division ?? ""}>
                    <SelectTrigger id="filterDivision" className="w-40">
                      <SelectValue placeholder="All divisions" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="">All divisions</SelectItem>
                      {divisionsForBranch(divisions, branchFilter).map((division) => (
                        <SelectItem key={division.id} value={String(division.id)}>
                          Division {division.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <Button type="submit" variant="outline">
                  Apply
                </Button>
              </form>

              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Role</TableHead>
                      <TableHead>Branch-Division</TableHead>
                      <TableHead>Details</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredUsers.map((user) => (
                      <TableRow key={user.id}>
                        <TableCell className="font-medium">{user.full_name || "—"}</TableCell>
                        <TableCell>{user.email}</TableCell>
                        <TableCell>
                          <Badge variant={user.role === "admin" ? "default" : "secondary"} className="capitalize">
                            {user.role}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {user.role === "student" && user.student_profiles
                            ? user.student_profiles.branches
                              ? `${user.student_profiles.branches.code}-${
                                  user.student_profiles.divisions?.name ?? "?"
                                }`
                              : "—"
                            : "—"}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {user.role === "student" && user.student_profiles
                            ? [
                                user.student_profiles.roll_no ? `Roll ${user.student_profiles.roll_no}` : null,
                                user.student_profiles.cgpa != null ? `CGPA ${user.student_profiles.cgpa}` : null,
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
