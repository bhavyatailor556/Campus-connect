import { Suspense } from "react";
import { RegisterForm, type BranchOption } from "@/components/auth/register-form";
import { createClient } from "@/lib/supabase/server";
import type { DivisionOption } from "@/lib/queries/profiles";
import { LoadingState } from "@/components/shared/data-state";

type DivisionRow = { id: number; branch_id: number; name: string };

export const metadata = {
  title: "Register",
};

/**
 * The branch and division lists are owner-managed data — they must be read
 * per request, never baked into a static page.
 */
export const dynamic = "force-dynamic";

/**
 * Branches and divisions come straight from the anon-readable reference
 * tables (see 0002/0008 security migrations). If the database is unreachable
 * the page still renders, with a clear warning and empty lists; nothing is
 * fabricated.
 */
async function loadReferenceData(): Promise<{
  branches: BranchOption[];
  divisions: DivisionOption[];
  unavailable: boolean;
}> {
  try {
    const supabase = await createClient();
    const [{ data: branches, error: branchesError }, { data: divisions, error: divisionsError }] =
      await Promise.all([
        supabase.from("branches").select("id, code, name").order("code"),
        supabase.from("divisions").select("id, branch_id, name").order("name"),
      ]);
    if (branchesError) throw new Error(branchesError.message);
    if (divisionsError) throw new Error(divisionsError.message);
    const divisionRows = (divisions ?? []) as unknown as DivisionRow[];
    return {
      branches: branches ?? [],
      divisions: divisionRows.map((row) => ({
        id: row.id,
        branchId: row.branch_id,
        name: row.name,
      })),
      unavailable: false,
    };
  } catch {
    return { branches: [], divisions: [], unavailable: true };
  }
}

export default async function RegisterPage() {
  const { branches, divisions, unavailable } = await loadReferenceData();
  return (
    <Suspense fallback={<LoadingState label="Loading registration…" />}>
      <RegisterForm
        branches={branches}
        divisions={divisions}
        branchesUnavailable={unavailable}
      />
    </Suspense>
  );
}
