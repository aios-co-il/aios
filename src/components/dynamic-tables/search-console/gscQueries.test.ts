import { describe, expect, it } from "vitest";

import {
  languageCounts,
  storedAhrefsRanks,
  tableQueries,
  top20Rows,
} from "./gscQueries";

/** A query row. */
function q(query: string, position: number, clicks = 0) {
  return { query, clicks, impressions: 100, ctr: 0.01, position };
}

const QUERIES = [
  q("נעליים", 4, 3),
  q("shoes", 12, 9),
  q("boots", 0, 1),
  q("נעלי sport", 2, 5),
];

describe("gscQueries", () => {
  it("counts Hebrew, English-only and all queries", () => {
    expect(languageCounts(QUERIES)).toEqual({ he: 2, en: 2, all: 4 });
  });

  it("filters by language and tracked phrases, then sorts unranked last", () => {
    const view = {
      langFilter: "all" as const,
      trackedOnly: null,
      search: "",
      sortBy: "position" as const,
      sortOrder: "asc" as const,
      rankOpts: {},
    };

    expect(tableQueries(QUERIES, view).at(-1)?.query).toBe("boots");
    expect(
      tableQueries(QUERIES, { ...view, langFilter: "en" })
        .map((r) => r.query)
        .sort(),
    ).toEqual(["boots", "shoes"]);
    expect(
      tableQueries(QUERIES, { ...view, trackedOnly: ["shoes"] }).map(
        (r) => r.query,
      ),
    ).toEqual(["shoes"]);
    expect(
      tableQueries(QUERIES, {
        ...view,
        sortBy: "clicks",
        sortOrder: "desc",
      }).map((r) => r.clicks),
    ).toEqual([9, 5, 3, 1]);
  });

  it("passes top-20 queries up and falls back to stored Ahrefs ranks", () => {
    expect(top20Rows(QUERIES).map((r) => r.keyword)).not.toContain("boots");
    expect(storedAhrefsRanks(["shoes", "boots"], { shoes: 3 })).toEqual([
      { keyword: "shoes", position: 3 },
    ]);
  });
});
