import Link from "next/link";
import { GraduationCapIcon } from "lucide-react";

/**
 * Centered layout for the login/register pages. The signed-out state is the
 * norm here; the proxy redirects signed-in users to their dashboard anyway.
 */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-muted/40">
      <header className="px-4 py-4">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-lg font-bold tracking-tight text-primary"
        >
          <GraduationCapIcon className="size-6" aria-hidden />
          CampusConnect
        </Link>
      </header>
      <main className="flex flex-1 items-start justify-center px-4 pb-16 pt-4 sm:pt-10">
        <div className="w-full max-w-md">{children}</div>
      </main>
    </div>
  );
}
