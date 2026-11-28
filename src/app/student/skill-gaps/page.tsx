import type { Metadata } from "next";
import { requireRole } from "@/lib/auth";
import {
  getOverallSkillGap,
  getResources,
  type OverallGap,
  type Resource,
} from "@/lib/queries/jobs";
import { EmptyState, ErrorState } from "@/components/shared/data-state";
import { PageHeader } from "@/components/layout/page-header";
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
  title: "Skill gaps",
};

function resourcesFor(resources: Resource[], skillId: number): Resource[] {
  return resources.filter((resource) => resource.skill_id === skillId);
}

export default async function StudentSkillGapsPage() {
  await requireRole("student");

  let gaps: OverallGap[] = [];
  let resources: Resource[] = [];
  let loadError: string | null = null;
  try {
    [gaps, resources] = await Promise.all([getOverallSkillGap(), getResources()]);
  } catch (error) {
    loadError = error instanceof Error ? error.message : "Could not load skill gaps.";
  }

  return (
    <>
      <PageHeader
        title="Skill gaps"
        description="Skills most often required by open jobs accepting your branch that you have not added."
      />

      {loadError ? <ErrorState message={loadError} /> : null}

      {!loadError ? (
        gaps.length === 0 ? (
          <EmptyState
            title="No gaps found"
            description="Either you already have all listed skills, or no open jobs apply to your branch yet."
          />
        ) : (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Most frequent missing skills</CardTitle>
              <CardDescription>
                Add them to your profile when you have them — required skills decide eligibility.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Skill</TableHead>
                      <TableHead>Missing in</TableHead>
                      <TableHead>Required in</TableHead>
                      <TableHead>Learning resources</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {gaps.map((gap) => {
                      const links = resourcesFor(resources, gap.skill_id);
                      return (
                        <TableRow key={gap.skill_id}>
                          <TableCell className="font-medium">{gap.skill_name}</TableCell>
                          <TableCell>{gap.missing_in_jobs} open job{gap.missing_in_jobs === 1 ? "" : "s"}</TableCell>
                          <TableCell>{gap.required_in_jobs} required</TableCell>
                          <TableCell>
                            {links.length === 0 ? (
                              <span className="text-muted-foreground">—</span>
                            ) : (
                              <ul className="grid gap-1">
                                {links.map((link) => (
                                  <li key={link.id}>
                                    <a
                                      href={link.url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="text-primary hover:underline"
                                    >
                                      {link.title}
                                    </a>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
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
