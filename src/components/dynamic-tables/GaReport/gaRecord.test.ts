import { describe, expect, it } from "vitest";
import { previousGaRange, recordsInRange, toNumber } from "./gaRecord";

const range = {
  start: new Date("2026-12-01T12:00:00"),
  end: new Date("2026-12-10T12:00:00"),
};

describe("recordsInRange", () => {
  const records = [
    { id: "in", data: { report_type: "daily", date: "2026-12-10" } },
    { id: "out", data: { report_type: "daily", date: "2026-11-30" } },
    { id: "undated", data: { report_type: "daily" } },
    { id: "other", data: { report_type: "top_pages", date: "2026-12-05" } },
  ];

  it("keeps rows of the type dated inside the range, whole days", () => {
    expect(recordsInRange(records, "daily", range).map((r) => r.id)).toEqual([
      "in",
    ]);
  });

  it("keeps undated rows when asked", () => {
    expect(
      recordsInRange(records, "daily", range, true).map((r) => r.id),
    ).toEqual(["in", "undated"]);
  });
});

describe("previousGaRange", () => {
  it("ends just before the current range with the same length", () => {
    const prev = previousGaRange(range);
    expect(prev.end.getTime()).toBe(range.start.getTime() - 1);
    expect(prev.end.getTime() - prev.start.getTime()).toBe(
      range.end.getTime() - range.start.getTime(),
    );
  });
});

describe("toNumber", () => {
  it("reads numbers and numeric strings, else 0", () => {
    expect(toNumber("1,234")).toBe(1234);
    expect(toNumber(NaN)).toBe(0);
    expect(toNumber(null)).toBe(0);
  });
});
