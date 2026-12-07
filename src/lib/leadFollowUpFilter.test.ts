import { describe, expect, it } from "vitest";
import {
  applyFollowUpFilter,
  followUpFilterFromPreset,
  followUpRpcParams,
} from "./leadFollowUpFilter";

/** Records the filter calls a PostgREST builder would receive. */
function recordingQuery() {
  const calls: Array<[string, string, string]> = [];
  const query = {
    calls,
    eq: (column: string, value: string) => {
      calls.push(["eq", column, value]);
      return query;
    },
    lt: (column: string, value: string) => {
      calls.push(["lt", column, value]);
      return query;
    },
    lte: (column: string, value: string) => {
      calls.push(["lte", column, value]);
      return query;
    },
    order: (column: string, options: { ascending: boolean }) => {
      calls.push(["order", column, options.ascending ? "asc" : "desc"]);
      return query;
    },
  };
  return query;
}

// 01:30 in Israel on 7 Dec is still 6 Dec in UTC.
const afterMidnightInIsrael = new Date("2026-12-06T23:30:00Z");

describe("applyFollowUpFilter", () => {
  it("shows only leads due today, not overdue ones", () => {
    const query = recordingQuery();

    applyFollowUpFilter(
      query,
      { today: true, overdue: false },
      afterMidnightInIsrael,
    );

    expect(query.calls).toEqual([
      ["eq", "follow_up_date", "2026-12-07"],
      ["order", "follow_up_date", "asc"],
    ]);
  });

  it("shows only overdue leads", () => {
    const query = recordingQuery();

    applyFollowUpFilter(
      query,
      { today: false, overdue: true },
      afterMidnightInIsrael,
    );

    expect(query.calls).toEqual([
      ["lt", "follow_up_date", "2026-12-07"],
      ["order", "follow_up_date", "asc"],
    ]);
  });

  it("shows due and overdue leads when both are chosen", () => {
    const query = recordingQuery();

    applyFollowUpFilter(
      query,
      { today: true, overdue: true },
      afterMidnightInIsrael,
    );

    expect(query.calls).toEqual([
      ["lte", "follow_up_date", "2026-12-07"],
      ["order", "follow_up_date", "asc"],
    ]);
  });

  it("leaves the query alone when neither is chosen", () => {
    const query = recordingQuery();

    applyFollowUpFilter(query, { today: false, overdue: false });

    expect(query.calls).toEqual([]);
  });
});

describe("followUpRpcParams", () => {
  it("passes both choices to get_leads_by_stages", () => {
    expect(followUpRpcParams({ today: true, overdue: false })).toEqual({
      p_follow_up_today: true,
      p_follow_up_overdue: false,
    });
  });
});

describe("followUpFilterFromPreset", () => {
  it("reads a preset saved before the overdue option existed", () => {
    expect(followUpFilterFromPreset({ followUpToday: true })).toEqual({
      today: true,
      overdue: false,
    });
  });
});
