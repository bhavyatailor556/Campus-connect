import { describe, expect, it } from "vitest";
import { describeRpcError } from "@/actions/rpc-errors";
import { RPC_ERROR_MESSAGES } from "@/types/app";

describe("describeRpcError", () => {
  it("maps every stable CC code to its friendly message", () => {
    for (const code of Object.keys(RPC_ERROR_MESSAGES)) {
      const friendly = describeRpcError({ message: `${code}: database detail` });
      expect(friendly.startsWith(RPC_ERROR_MESSAGES[code as keyof typeof RPC_ERROR_MESSAGES])).toBe(
        true,
      );
    }
  });

  it("appends the database detail after the friendly message", () => {
    const result = describeRpcError({ message: "CC011: cannot move an application from applied to selected" });
    expect(result).toContain("That action is not allowed at this stage.");
    expect(result).toContain("cannot move an application");
  });

  it("passes through unknown database errors unchanged", () => {
    expect(describeRpcError({ message: "some unexpected database failure" })).toBe(
      "some unexpected database failure",
    );
  });

  it("returns a generic message for empty errors", () => {
    expect(describeRpcError(null)).toBe("Something went wrong. Please try again.");
    expect(describeRpcError(undefined)).toBe("Something went wrong. Please try again.");
    expect(describeRpcError({ message: "" })).toBe("Something went wrong. Please try again.");
  });
});
