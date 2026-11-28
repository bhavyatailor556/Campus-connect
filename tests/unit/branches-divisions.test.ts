import { describe, expect, it } from "vitest";
import { divisionsForBranch, type DivisionOption } from "@/lib/branch-divisions";

/**
 * Branch-division structure check (owner-approved 2026-11-29): four branches
 * with exactly A-D each — 16 combinations. The helper filters a fetched
 * division list down to one branch; these tests also pin the approved
 * fixture shape used across dropdowns.
 */
const approvedDivisions: DivisionOption[] = [
  { id: 1, branchId: 1, name: "A" },
  { id: 2, branchId: 1, name: "B" },
  { id: 3, branchId: 1, name: "C" },
  { id: 4, branchId: 1, name: "D" },
  { id: 5, branchId: 2, name: "A" },
  { id: 6, branchId: 2, name: "B" },
  { id: 7, branchId: 2, name: "C" },
  { id: 8, branchId: 2, name: "D" },
  { id: 9, branchId: 3, name: "A" },
  { id: 10, branchId: 3, name: "B" },
  { id: 11, branchId: 3, name: "C" },
  { id: 12, branchId: 3, name: "D" },
  { id: 13, branchId: 4, name: "A" },
  { id: 14, branchId: 4, name: "B" },
  { id: 15, branchId: 4, name: "C" },
  { id: 16, branchId: 4, name: "D" },
];

describe("divisionsForBranch", () => {
  it("returns exactly the four A-D divisions of the requested branch", () => {
    const result = divisionsForBranch(approvedDivisions, 1);
    expect(result.map((d) => d.name)).toEqual(["A", "B", "C", "D"]);
    expect(result.every((d) => d.branchId === 1)).toBe(true);
  });

  it("works for every branch id in the approved structure", () => {
    for (const branchId of [1, 2, 3, 4]) {
      const result = divisionsForBranch(approvedDivisions, branchId);
      expect(result.length).toBe(4);
      expect(result.map((d) => d.name)).toEqual(["A", "B", "C", "D"]);
    }
  });

  it("returns nothing for unknown branches or missing selection", () => {
    expect(divisionsForBranch(approvedDivisions, 99)).toEqual([]);
    expect(divisionsForBranch(approvedDivisions, null)).toEqual([]);
  });

  it("does not contain a division E anywhere in the approved fixture", () => {
    expect(approvedDivisions.some((d) => d.name === "E")).toBe(false);
  });
});
