import { describe, expect, it } from "vitest";
import {
  applyLeadDateRange,
  leadDateFieldFromPreset,
  leadDateRangeRpcParams,
} from "./leadDateRange";

/** Records the filter calls a PostgREST builder would receive. */
function recordingQuery() {
  const calls: Array<[string, string, string]> = [];
  const query = {
    calls,
    gte: (column: string, value: string) => {
      calls.push(["gte", column, value]);
      return query;
    },
    lte: (column: string, value: string) => {
      calls.push(["lte", column, value]);
      return query;
    },
  };
  return query;
}

// The calendar picker returns local midnight of the picked day.
const dec7 = new Date(2026, 11, 7);

describe("applyLeadDateRange", () => {
  it("finds leads due back on the picked day, whenever they were created", () => {
    const query = recordingQuery();

    applyLeadDateRange(query, {
      field: "follow_up_date",
      start: dec7,
      end: dec7,
    });

    expect(query.calls).toEqual([
      ["gte", "follow_up_date", "2026-12-07"],
      ["lte", "follow_up_date", "2026-12-07"],
    ]);
  });

  it("keeps filtering by creation time by default", () => {
    const query = recordingQuery();

    applyLeadDateRange(query, { field: "created_at", start: dec7, end: dec7 });

    const endOfDay = new Date(2026, 11, 7, 23, 59, 59, 999);
    expect(query.calls).toEqual([
      ["gte", "created_at", dec7.toISOString()],
      ["lte", "created_at", endOfDay.toISOString()],
    ]);
  });

  it("adds nothing without dates", () => {
    const query = recordingQuery();

    applyLeadDateRange(query, { field: "follow_up_date" });

    expect(query.calls).toEqual([]);
  });
});

describe("leadDateRangeRpcParams", () => {
  it("passes follow-up days, not creation times", () => {
    expect(
      leadDateRangeRpcParams({
        field: "follow_up_date",
        start: dec7,
        end: dec7,
      }),
    ).toEqual({ p_follow_up_from: "2026-12-07", p_follow_up_to: "2026-12-07" });
  });

  it("passes creation times for the creation field", () => {
    const params = leadDateRangeRpcParams({ field: "created_at", start: dec7 });

    expect(params).toEqual({
      p_start_date: dec7.toISOString(),
      p_end_date: undefined,
    });
  });
});

describe("leadDateFieldFromPreset", () => {
  it("reads presets saved before the field existed as creation", () => {
    expect(leadDateFieldFromPreset({})).toBe("created_at");
    expect(leadDateFieldFromPreset({ dateField: "follow_up_date" })).toBe(
      "follow_up_date",
    );
  });
});
