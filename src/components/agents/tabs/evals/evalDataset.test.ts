import { describe, expect, it } from "vitest";
import { readEvalDataset, validateEvalDataset } from "./evalDataset";

describe("evalDataset.test.ts", () => {
  it("counts legacy input-only cases without imposing editor requirements", () => {
    expect(readEvalDataset([{ input: "a" }, { input: "b" }])).toHaveLength(2);
  });
  it("rejects malformed edited cases", () => {
    expect(() =>
      validateEvalDataset([{ input: {}, expected: "ok" }]),
    ).toThrow();
  });
});
