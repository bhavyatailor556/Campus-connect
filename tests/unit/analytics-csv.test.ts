import { describe, expect, it, vi } from "vitest";

// analytics.ts pulls in the server client (which imports "server-only");
// the pure helpers under test need that guard neutralised in Node.
vi.mock("server-only", () => ({}));

import { computePlacementRate, csvEscape, toCsv } from "@/lib/analytics";

describe("csvEscape", () => {
  it("leaves plain values untouched", () => {
    expect(csvEscape("plain")).toBe("plain");
    expect(csvEscape(123)).toBe("123");
  });

  it("renders null and undefined as empty fields", () => {
    expect(csvEscape(null)).toBe("");
    expect(csvEscape(undefined)).toBe("");
  });

  it("wraps values containing commas, quotes or newlines and doubles quotes", () => {
    expect(csvEscape("a,b")).toBe('"a,b"');
    expect(csvEscape('say "hi"')).toBe('"say ""hi"""');
    expect(csvEscape("line1\nline2")).toBe('"line1\nline2"');
    expect(csvEscape("line1\r\nline2")).toBe('"line1\r\nline2"');
  });
});

describe("toCsv", () => {
  it("produces CRLF rows with a trailing newline", () => {
    const csv = toCsv(["id", "name"], [[1, "Test User"], [2, null]]);
    expect(csv).toBe('id,name\r\n1,Test User\r\n2,\r\n');
  });

  it("escapes every cell independently", () => {
    const csv = toCsv(["note"], [['has,comma', 'has"quote']]);
    expect(csv).toBe('note\r\n"has,comma","has""quote"\r\n');
  });
});

describe("computePlacementRate", () => {
  it("computes placed ÷ active × 100 with one decimal", () => {
    expect(computePlacementRate(3, 8)).toBe(37.5);
    expect(computePlacementRate(1, 3)).toBe(33.3);
  });

  it("is null when there are no active students (no division by zero)", () => {
    expect(computePlacementRate(0, 0)).toBe(null);
    expect(computePlacementRate(5, 0)).toBe(null);
  });

  it("caps at 100 only if data is consistent (over-count still computes)", () => {
    expect(computePlacementRate(10, 10)).toBe(100);
  });
});
