/**
 * Client-safe branch/division helpers and types.
 *
 * Pure module: no server imports, safe in Client Components (dropdowns
 * filter divisions by the selected branch) and in unit tests.
 */

export type BranchOption = { id: number; code: string; name: string };

export type DivisionOption = { id: number; branchId: number; name: string };

/** Divisions belonging to one branch, in A-D order. Pure — unit-tested. */
export function divisionsForBranch(
  divisions: DivisionOption[],
  branchId: number | null,
): DivisionOption[] {
  if (branchId === null) return [];
  return divisions
    .filter((division) => division.branchId === branchId)
    .sort((a, b) => a.name.localeCompare(b.name));
}
