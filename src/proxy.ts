import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";
import { getDashboardPath } from "@/types/app";

/**
 * Next.js 16 proxy (formerly middleware). Runs before each request.
 *
 * It ONLY refreshes sessions and redirects. It is not the authorization
 * layer: every protected page, Server Action and Route Handler must call the
 * guards in src/lib/auth.ts itself. The database (RLS + checked functions)
 * enforces authorization even if someone calls the Supabase API directly.
 */

const PROTECTED_PREFIXES = ["/student", "/recruiter", "/admin"];

function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

export async function proxy(request: NextRequest) {
  const { response, user } = await updateSession(request);
  const { pathname } = request.nextUrl;

  // API routes speak JSON, not redirects.
  if (pathname.startsWith("/api/") && !user) {
    return NextResponse.json(
      { error: "Authentication required" },
      { status: 401 },
    );
  }

  // Unauthenticated visitors cannot enter a role area.
  if (!user && isProtectedPath(pathname)) {
    const login = new URL("/login", request.url);
    login.searchParams.set("next", pathname);
    return NextResponse.redirect(login);
  }

  if (user && !user.isActive) {
    // Disabled accounts are bounced out of role areas and auth pages.
    if (isProtectedPath(pathname) || pathname === "/login" || pathname === "/register") {
      const login = new URL("/login", request.url);
      login.searchParams.set("error", "account-disabled");
      return NextResponse.redirect(login);
    }
    return response;
  }

  // Signed-in users have no business on the auth pages; send them to their
  // dashboard. Their database role decides where, and pages/actions still
  // verify the role themselves.
  if (user?.role && (pathname === "/login" || pathname === "/register")) {
    return NextResponse.redirect(new URL(getDashboardPath(user.role), request.url));
  }

  return response;
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico, sitemap.xml, robots.txt (metadata files)
     * - common static image extensions
     */
    "/((?!_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
