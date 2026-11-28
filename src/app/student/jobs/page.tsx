import type { Metadata } from "next";
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { getStudentJobMatches, type JobMatch } from "@/lib/queries/jobs";
import { ErrorState } from "@/components/shared/data-state";
import { PageHeader } from "@/components/layout/page-header";
import { JobMatchCard } from "@/components/jobs/job-match-card";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { EmptyState } from "@/components/shared/data-state";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SearchIcon } from "lucide-react";

export const metadata: Metadata = {
  title: "Jobs",
};

type SearchParams = { q?: string; type?: string; eligibility?: string; sort?: string };

  function filterAndSort(matches: JobMatch[], sp: SearchParams): JobMatch[] {
    let result = matches;
    const q = (sp.q ?? "").trim().toLowerCase();
    if (q) {
      result = result.filter(
        (job) =>
          job.title.toLowerCase().includes(q) ||
          job.company_name.toLowerCase().includes(q) ||
          (job.location ?? "").toLowerCase().includes(q),
      );
    }
    if (sp.type === "full_time" || sp.type === "internship") {
      result = result.filter((job) => job.job_type === sp.type);
    }
    if (sp.eligibility === "eligible") result = result.filter((job) => job.eligible);
    if (sp.eligibility === "close") result = result.filter((job) => !job.eligible && job.required_total > 0 && job.required_matched < job.required_total);
    const sorted = [...result];
    switch (sp.sort) {
      case "deadline":
        sorted.sort((a, b) => (a.deadline ?? "9999").localeCompare(b.deadline ?? "9999"));
        break;
      case "company":
        sorted.sort((a, b) => a.company_name.localeCompare(b.company_name));
        break;
      case "match":
      default:
        sorted.sort((a, b) => (b.match_score ?? -1) - (a.match_score ?? -1));
    }
    return sorted;
  }


export default async function StudentJobsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  await requireRole("student");
  const sp = await searchParams;

  let matches: JobMatch[] = [];
  let loadError: string | null = null;
  try {
    matches = await getStudentJobMatches();
  } catch (error) {
    loadError = error instanceof Error ? error.message : "Could not load jobs.";
  }

  const jobs = loadError ? [] : filterAndSort(matches, sp);

  function filterLink(label: string, params: Record<string, string | undefined>) {
    const usp = new URLSearchParams();
    const merged: Record<string, string | undefined> = { ...sp, ...params };
    for (const [key, value] of Object.entries(merged)) {
      if (value) usp.set(key, value);
    }
    const qs = usp.toString();
    const active = Object.entries(params).every(
      ([key, value]) => (merged[key] ?? undefined) === (value ?? undefined),
    );
    return (
      <Link
        key={label}
        href={`/student/jobs${qs ? `?${qs}` : ""}`}
        className={`rounded-md border px-3 py-1.5 text-sm ${
          active ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted"
        }`}
      >
        {label}
      </Link>
    );
  }

  return (
    <>
      <PageHeader
        title="Jobs"
        description="Approved, open jobs. The match score compares listed skills with yours — required skills count double."
      />

      <div className="grid gap-4">
        <form method="get" className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-56 flex-1">
            <SearchIcon
              className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted-foreground"
              aria-hidden
            />
            <Input
              name="q"
              defaultValue={sp.q ?? ""}
              placeholder="Search title, company or location"
              className="pl-8"
              aria-label="Search jobs"
            />
          </div>
          <Select name="type" defaultValue={sp.type ?? "any"}>
            <SelectTrigger className="w-36" aria-label="Job type filter">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="any">Any type</SelectItem>
              <SelectItem value="full_time">Full-time</SelectItem>
              <SelectItem value="internship">Internship</SelectItem>
            </SelectContent>
          </Select>
          <Select name="sort" defaultValue={sp.sort ?? "match"}>
            <SelectTrigger className="w-44" aria-label="Sort">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="match">Sort by match</SelectItem>
              <SelectItem value="deadline">Sort by deadline</SelectItem>
              <SelectItem value="company">Sort by company</SelectItem>
            </SelectContent>
          </Select>
          <button type="submit" className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">
            Apply filters
          </button>
        </form>

        <div className="flex flex-wrap gap-2">
          {filterLink("All", { eligibility: undefined })}
          {filterLink("Eligible", { eligibility: "eligible" })}
          {filterLink("Close matches", { eligibility: "close" })}
        </div>

        {loadError ? (
          <ErrorState message={loadError} />
        ) : jobs.length === 0 ? (
          <EmptyState
            title="No jobs match"
            description={
              matches.length === 0
                ? "No approved jobs are open right now. Check back soon."
                : "Try clearing the search or filters."
            }
          />
        ) : (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{jobs.length} job{jobs.length === 1 ? "" : "s"}</CardTitle>
              <CardDescription>
                Eligibility is re-checked at application time.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3">
              {jobs.map((job) => (
                <JobMatchCard key={job.job_id} job={job} />
              ))}
            </CardContent>
          </Card>
        )}
      </div>
    </>
  );
}
