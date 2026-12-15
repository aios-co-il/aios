import { describe, expect, it } from "vitest";
import { readEvalResults } from "./evalResults";

describe("evalResults.test.ts", () => {
  it("validates verdicts instead of coercing string false", () => {
    expect(
      readEvalResults([{ passed: "false", score: 1, input: "q" }])[0].passed,
    ).toBe(false);
  });
});
