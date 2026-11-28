import { Suspense } from "react";
import { RegisterForm, type BranchOption } from "@/components/auth/register-form";
import { createClient } from "@/lib/supabase/server";
import { LoadingState } from "@/components/shared/data-state";

export const metadata = {
  title: "Register",
};

/**
 * The branch list is owner-managed data — it must be read per request, never
 * baked into a static page.
 */
export const dynamic = "force-dynamic";

/**
 * The branch list comes straight from the anon-readable `branches` table —
 * the only table anonymous visitors can read (see 0002_security.sql). If the
 * database is unreachable the page still renders, with a clear warning and
 * an empty list; nothing is fabricated.
 */
async function loadBranches(): Promise<{ branches: BranchOption[]; unavailable: boolean }> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("branches")
      .select("id, code, name")
      .order("code");
    if (error) throw new Error(error.message);
    return { branches: data ?? [], unavailable: false };
  } catch {
    return { branches: [], unavailable: true };
  }
}

export default async function RegisterPage() {
  const { branches, unavailable } = await loadBranches();
  return (
    <Suspense fallback={<LoadingState label="Loading registration…" />}>
      <RegisterForm branches={branches} branchesUnavailable={unavailable} />
    </Suspense>
  );
}
