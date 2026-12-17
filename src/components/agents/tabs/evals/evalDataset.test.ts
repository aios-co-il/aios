import { describe, expect, it } from "vitest";
import { countEvalCases, validateEvalDataset } from "./evalDataset";

describe("evalDataset.test.ts", () => {
  it("counts legacy input-only cases without imposing editor requirements", () => {
    expect(countEvalCases([{ input: "a" }, { input: "b" }])).toBe(2);
  });
  it("counts mixed legacy expected values without dropping valid siblings", () => {
    expect(
      countEvalCases([
        { input: "q", expected: null },
        { input: "r", expected: "s" },
      ]),
    ).toBe(2);
  });

  it("rejects malformed edited cases", () => {
    expect(() =>
      validateEvalDataset([{ input: {}, expected: "ok" }]),
    ).toThrow();
  });
});
