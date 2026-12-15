import { describe, expect, it } from "vitest";
import { readExecutionResult } from "./executionResult";

describe("executionResult.test.ts", () => {
  it("rejects malformed approval links", () => {
    expect(
      readExecutionResult({ pr_url: { url: "x" } }).pr_url,
    ).toBeUndefined();
  });
});
