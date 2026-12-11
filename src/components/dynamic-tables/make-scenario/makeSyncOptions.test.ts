import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  getDateRangeFromPreset,
  resolveSyncDateRange,
} from "./makeSyncOptions";

describe("make sync date ranges", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 11, 15, 30));
  });
  afterEach(() => vi.useRealTimers());

  it("counts each preset back from today", () => {
    expect(getDateRangeFromPreset("last_7_days")).toEqual({
      start_date: "2026-12-04",
      end_date: "2026-12-11",
    });
    expect(getDateRangeFromPreset("last_90_days").start_date).toBe(
      "2026-09-11",
    );
    expect(getDateRangeFromPreset("last_year").start_date).toBe("2025-12-11");
    expect(getDateRangeFromPreset("custom").start_date).toBe("2026-11-11");
  });

  it("uses custom dates only when both are set", () => {
    const a = new Date(2026, 0, 2);
    const b = new Date(2026, 0, 9);
    expect(resolveSyncDateRange("custom", a, b)).toEqual({
      start_date: "2026-01-02",
      end_date: "2026-01-09",
    });
    expect(resolveSyncDateRange("custom", a, undefined).start_date).toBe(
      "2026-11-11",
    );
  });
});
