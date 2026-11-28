import { Badge } from "@/components/ui/badge";
import type { ApplicationStatus, JobStatus } from "@/types/app";

/** Consistent status coloring across student, recruiter and admin views. */
export function ApplicationStatusBadge({ status }: { status: string }) {
  const label = status.replaceAll("_", " ");
  switch (status as ApplicationStatus) {
    case "applied":
      return <Badge variant="outline" className="capitalize">{label}</Badge>;
    case "shortlisted":
      return <Badge variant="secondary" className="capitalize">{label}</Badge>;
    case "interview_scheduled":
      return <Badge className="capitalize bg-brand-blue text-white">{label}</Badge>;
    case "selected":
      return <Badge className="capitalize bg-emerald-700 text-white">{label}</Badge>;
    case "rejected":
      return <Badge variant="destructive" className="capitalize">{label}</Badge>;
    default:
      return <Badge variant="outline" className="capitalize">{label}</Badge>;
  }
}

export function JobStatusBadge({ status }: { status: string }) {
  const label = status.replaceAll("_", " ");
  switch (status as JobStatus) {
    case "pending":
      return <Badge variant="secondary" className="capitalize">{label}</Badge>;
    case "approved":
      return <Badge className="capitalize bg-emerald-700 text-white">{label}</Badge>;
    case "rejected":
      return <Badge variant="destructive" className="capitalize">{label}</Badge>;
    case "closed":
      return <Badge variant="outline" className="capitalize">{label}</Badge>;
    default:
      return <Badge variant="outline" className="capitalize">{label}</Badge>;
  }
}
