import { describe, expect, it } from "vitest";

import { aggregateGscRecords, visibleGscQueries } from "./gscRows";

const NOW = new Date("2026-12-11T10:00:00Z");

/** A stored row of one query on one day. */
function row(
  date: string | null,
  query: string,
  clicks: number,
  impressions: number,
  position: number,
) {
  return {
    id: `${query}-${date}`,
    data: { date, query, clicks, impressions, position },
  };
}

describe("aggregateGscRecords", () => {
  it("keeps rows in the window and undated rows, and sums the totals", () => {
    const records = [
      row("2026-12-09", "shoes", 3, 30, 2),
      row("2026-11-01", "shoes", 50, 500, 2),
      row(null, "boots", 1, 70, 15),
    ];

    const { queries, totals } = aggregateGscRecords(
      records,
      "last_7_days",
      NOW,
    );

    expect(queries.map((q) => q.query).sort()).toEqual(["boots", "shoes"]);
    expect(totals).toEqual({
      clicks: 4,
      impressions: 100,
      avgCtr: 0.04,
      firstPageQueries: 1,
      totalQueries: 2,
    });
    expect(aggregateGscRecords(records, "all", NOW).totals.clicks).toBe(54);
  });
});

describe("visibleGscQueries", () => {
  it("filters by search and sorts unranked queries last", () => {
    const { queries } = aggregateGscRecords(
      [
        row(null, "red shoes", 1, 10, 0),
        row(null, "shoes", 2, 10, 5),
        row(null, "blue shoes", 3, 10, 1),
      ],
      "all",
      NOW,
    );

    const byPosition = visibleGscQueries(queries, "SHOES", "position", "desc");
    const byClicks = visibleGscQueries(queries, "", "clicks", "desc");

    expect(byPosition.map((q) => q.query)).toEqual([
      "shoes",
      "blue shoes",
      "red shoes",
    ]);
    expect(byClicks.map((q) => q.clicks)).toEqual([3, 2, 1]);
  });
});
