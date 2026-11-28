import Link from "next/link";
import { GraduationCapIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

export const metadata = {
  title: "About",
};

export default function AboutPage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b">
        <div className="mx-auto flex w-full max-w-3xl items-center justify-between px-4 py-4 sm:px-6">
          <Link
            href="/"
            className="flex items-center gap-2 text-lg font-bold tracking-tight text-primary"
          >
            <GraduationCapIcon className="size-6" aria-hidden />
            CampusConnect
          </Link>
          <Button variant="ghost" asChild>
            <Link href="/login">Sign in</Link>
          </Button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6">
        <h1 className="text-3xl font-bold tracking-tight">About CampusConnect</h1>

        <div className="mt-6 space-y-6 text-muted-foreground">
          <div className="rounded-lg border border-dashed bg-muted/40 p-4 text-sm">
            CampusConnect is a <strong className="text-foreground">student-developed prototype</strong>{" "}
            for the placement process at TCET, Mumbai. It is <strong className="text-foreground">not</strong>{" "}
            an officially approved TCET system, does not imply college endorsement and uses no
            official branding.
          </div>

          <section aria-labelledby="about-purpose">
            <h2 id="about-purpose" className="text-lg font-semibold text-foreground">
              What it does
            </h2>
            <p className="mt-2">
              Students maintain an academic profile and self-declared skills, browse approved job
              postings, see a transparent skill-match score with the exact gaps explained, and apply
              with their resume. Recruiters post jobs that go live only after an admin review,
              manage applicants for their own openings, and schedule interviews. The placement cell
              administers accounts, approvals, drives, announcements and preparation resources.
            </p>
          </section>

          <section aria-labelledby="about-matching">
            <h2 id="about-matching" className="text-lg font-semibold text-foreground">
              How the match score works
            </h2>
            <p className="mt-2">
              The score is a fixed formula computed in the database — never an AI prediction:
              required skills weigh double compared to preferred ones,
              scored as 100 × (2·matched required + matched preferred) ÷ (2·required + preferred).
              Jobs with no listed skills show no score. It measures overlap with self-declared
              skills only; it is not a prediction of selection.
            </p>
          </section>

          <section aria-labelledby="about-privacy">
            <h2 id="about-privacy" className="text-lg font-semibold text-foreground">
              Privacy
            </h2>
            <p className="mt-2">
              Resumes and certificates live in private storage. A recruiter can only see the
              profiles, resumes and certificates of students who applied to that recruiter&apos;s own
              jobs. Row Level Security in the database enforces every rule, even for direct API
              calls.
            </p>
          </section>

          <section aria-labelledby="about-tech">
            <h2 id="about-tech" className="text-lg font-semibold text-foreground">
              Technology
            </h2>
            <p className="mt-2">
              Next.js 16 (App Router, TypeScript), Tailwind CSS with shadcn/ui, Supabase (Postgres
              with Row Level Security, Auth, Storage, Realtime), Zod validation and Recharts.
            </p>
          </section>
        </div>

        <div className="mt-10 flex gap-3">
          <Button asChild>
            <Link href="/register">Get started</Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href="/">Back home</Link>
          </Button>
        </div>
      </main>
    </div>
  );
}
