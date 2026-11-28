import Link from "next/link";
import {
  BellIcon,
  BriefcaseIcon,
  Building2Icon,
  CalendarDaysIcon,
  FileTextIcon,
  GraduationCapIcon,
  ShieldCheckIcon,
  TargetIcon,
  UsersIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

/**
 * Public landing page. Static, no data access. CampusConnect is a
 * student-developed prototype — the disclaimer is part of the design,
 * never boilerplate.
 */

const roleCards = [
  {
    icon: GraduationCapIcon,
    role: "Students",
    description:
      "Build your profile, discover eligible jobs with a transparent skill-match score, see exactly what you're missing, apply with your resume and track interviews.",
    points: ["Eligibility explained, not hidden", "Skill gap analysis with resources", "Live application status"],
  },
  {
    icon: Building2Icon,
    role: "Recruiters",
    description:
      "Create your company profile, post jobs for review, review applicants for your own openings, schedule interviews and record outcomes.",
    points: ["Only approved jobs go live", "Applicant privacy respected", "Round-free, simple workflow"],
  },
  {
    icon: UsersIcon,
    role: "Admins",
    description:
      "Review job postings, manage accounts, publish drives, announcements and preparation resources, monitor applications and export reports.",
    points: ["Job approval with review notes", "Enable/disable accounts", "Analytics and CSV reports"],
  },
];

const features = [
  { icon: TargetIcon, title: "Transparent matching", text: "Required skills count twice as much as preferred ones. The score is a formula, not a black box." },
  { icon: BellIcon, title: "Live notifications", text: "Status changes, interview schedules and announcements appear instantly — with email for what matters." },
  { icon: ShieldCheckIcon, title: "Privacy by design", text: "Resumes live in private storage. Recruiters see applicants only for their own jobs, after submission." },
];

export default function LandingPage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-2 text-lg font-bold tracking-tight text-primary">
            <GraduationCapIcon className="size-6" aria-hidden />
            CampusConnect
          </div>
          <div className="flex items-center gap-2">
            <Button variant="ghost" asChild>
              <Link href="/login">Sign in</Link>
            </Button>
            <Button asChild>
              <Link href="/register">Get started</Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 sm:px-6">
        <section className="py-16 text-center sm:py-24">
          <Badge variant="secondary" className="mb-4">
            Student-developed prototype
          </Badge>
          <h1 className="mx-auto max-w-3xl text-4xl font-extrabold tracking-tight sm:text-5xl">
            The placement portal built by students, for the placement season.
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-muted-foreground">
            CampusConnect connects students, recruiters and the placement cell in one place —
            with clear eligibility, honest skill matching and instant updates.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Button size="lg" asChild>
              <Link href="/register">Create an account</Link>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <Link href="/about">Learn more</Link>
            </Button>
          </div>
        </section>

        <section aria-labelledby="roles-heading" className="pb-16">
          <h2 id="roles-heading" className="mb-6 text-center text-2xl font-bold tracking-tight">
            One portal, three roles
          </h2>
          <div className="grid gap-4 md:grid-cols-3">
            {roleCards.map((card) => (
              <Card key={card.role}>
                <CardHeader>
                  <card.icon className="mb-2 size-6 text-brand-blue" aria-hidden />
                  <CardTitle>{card.role}</CardTitle>
                  <CardDescription>{card.description}</CardDescription>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-1.5 text-sm text-muted-foreground">
                    {card.points.map((point) => (
                      <li key={point} className="flex items-center gap-2">
                        <span aria-hidden className="size-1.5 rounded-full bg-brand-orange" />
                        {point}
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        <section aria-labelledby="features-heading" className="pb-16">
          <h2 id="features-heading" className="mb-6 text-center text-2xl font-bold tracking-tight">
            Built to be understood
          </h2>
          <div className="grid gap-4 md:grid-cols-3">
            {features.map((feature) => (
              <div key={feature.title} className="rounded-lg border p-5">
                <feature.icon className="mb-3 size-5 text-brand-orange" aria-hidden />
                <h3 className="font-semibold">{feature.title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{feature.text}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t">
        <div className="mx-auto w-full max-w-6xl px-4 py-6 text-center text-sm text-muted-foreground sm:px-6">
          <p className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
            <span className="inline-flex items-center gap-1.5">
              <BriefcaseIcon className="size-3.5" aria-hidden /> Jobs
            </span>
            <span className="inline-flex items-center gap-1.5">
              <FileTextIcon className="size-3.5" aria-hidden /> Applications
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CalendarDaysIcon className="size-3.5" aria-hidden /> Interviews
            </span>
          </p>
          <p className="mt-3">
            CampusConnect is a student-developed project for TCET, Mumbai. It is{" "}
            <strong>not</strong> an officially approved TCET system and holds no official
            endorsement.
          </p>
        </div>
      </footer>
    </div>
  );
}
