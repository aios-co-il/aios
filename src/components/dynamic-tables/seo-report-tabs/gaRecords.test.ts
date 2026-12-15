import { describe, expect, it } from "vitest";
import { gaSyncRange, mergeGaRecords } from "./gaRecords";

describe("mergeGaRecords", () => {
  it("puts new aggregate rows first and skips ones already listed", () => {
    const base = [{ id: "a", data: {} }];
    const agg = [
      { id: "a", data: { dup: true } },
      { id: "b", data: {} },
    ];
    expect(mergeGaRecords(base, agg).map((row) => row.id)).toEqual(["b", "a"]);
  });

  it("treats missing lists as empty", () => {
    expect(mergeGaRecords(undefined, null)).toEqual([]);
  });
});

describe("gaSyncRange", () => {
  it("covers the last 90 days", () => {
    expect(gaSyncRange(new Date("2026-12-11T10:00:00Z"))).toEqual({
      startDate: "2026-09-12",
      endDate: "2026-12-11",
    });
  });
});
