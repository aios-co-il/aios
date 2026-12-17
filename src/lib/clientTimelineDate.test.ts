import { describe, expect, it } from "vitest";
import { normalizeOptionalClientDate } from "./clientTimelineDate";

describe("normalizeOptionalClientDate", () => {
  it("clears empty strings and whitespace", () => {
    expect(normalizeOptionalClientDate("")).toBeNull();
    expect(normalizeOptionalClientDate("   ")).toBeNull();
    expect(normalizeOptionalClientDate(null)).toBeNull();
    expect(normalizeOptionalClientDate(undefined)).toBeNull();
  });

  it("preserves valid dates", () => {
    expect(normalizeOptionalClientDate("2026-09-01")).toBe("2026-09-01");
  });
});
