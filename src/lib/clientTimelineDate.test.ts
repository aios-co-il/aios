import { describe, expect, it } from "vitest";
import {
  clientTimelineRangeValid,
  isStrictClientTimelineDate,
  normalizeOptionalClientDate,
} from "./clientTimelineDate";

describe("isStrictClientTimelineDate", () => {
  it("rejects MDY and invalid calendar days", () => {
    expect(isStrictClientTimelineDate("01/02/2026")).toBe(false);
    expect(isStrictClientTimelineDate("2026-02-30")).toBe(false);
    expect(isStrictClientTimelineDate("0000-01-01")).toBe(false);
    expect(isStrictClientTimelineDate("10000-01-01")).toBe(false);
    expect(isStrictClientTimelineDate("2026-09-01")).toBe(true);
  });

  it("orders ISO dates lexicographically", () => {
    expect(clientTimelineRangeValid("2026-01-01", "2026-02-01")).toBe(true);
    expect(clientTimelineRangeValid("2026-02-01", "2026-01-01")).toBe(false);
  });
});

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
