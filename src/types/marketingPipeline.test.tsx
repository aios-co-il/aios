import { describe, expect, it } from "vitest";
import { isApprovalMode } from "./marketingPipeline";

describe("marketing pipeline helpers", () => {
  it("recognizes approval modes", () => {
    expect(isApprovalMode("hybrid")).toBe(true);
    expect(isApprovalMode("sometimes")).toBe(false);
  });
});
