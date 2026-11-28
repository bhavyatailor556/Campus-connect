import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { JobMatch } from "@/lib/queries/jobs";

/**
 * One job in a student list. Score rules: one decimal from the database,
 * displayed rounded to the nearest integer (62.5 → 63); jobs with no listed
 * skills show "no score" instead of a number.
 */
export function MatchScore({ score }: { score: number | null }) {
  if (score === null) {
    return <Badge variant="outline">No skills listed</Badge>;
  }
  return (
    <Badge className={score >= 70 ? "bg-emerald-700 text-white" : "bg-brand-blue text-white"}>
      {Math.round(score)}% match
    </Badge>
  );
}

export function JobMatchCard({ job }: { job: JobMatch }) {
  const deadline = job.deadline
    ? new Date(`${job.deadline}T23:59:59`).toLocaleDateString()
    : "No deadline";
  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <CardTitle className="text-base">
              <Link href={`/student/jobs/${job.job_id}`} className="hover:underline">
                {job.title}
              </Link>
            </CardTitle>
            <CardDescription>
              {job.company_name} · {job.job_type === "full_time" ? "Full-time" : "Internship"}
              {job.location ? ` · ${job.location}` : ""}
              {job.salary_text ? ` · ${job.salary_text}` : ""}
            </CardDescription>
          </div>
          <MatchScore score={job.match_score} />
        </div>
      </CardHeader>
      <CardContent className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Apply by <span className="font-medium text-foreground">{deadline}</span>
          {job.eligible ? (
            <span className="text-emerald-700"> · You are eligible</span>
          ) : (
            <span className="text-destructive"> · Not eligible yet</span>
          )}
        </p>
        <Button variant="outline" size="sm" asChild>
          <Link href={`/student/jobs/${job.job_id}`}>View details</Link>
        </Button>
      </CardContent>
    </Card>
  );
}
