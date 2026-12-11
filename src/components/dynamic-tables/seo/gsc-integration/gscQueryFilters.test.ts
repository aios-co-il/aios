import { describe, expect, it } from "vitest";
import { countGscLangs, filterAndSortGscRows } from "./gscQueryFilters";

/** Query row with the given keyword, clicks and position. */
function row(keyword: string, clicks: number, position: number) {
  return { keyword, clicks, impressions: 0, ctr: 0, position };
}
const data = [row("נעליים", 5, 3), row("shoes", 9, 1), row("123", 1, 50)];

describe("gscQueryFilters", () => {
  it("counts queries per language", () => {
    expect(countGscLangs(data)).toEqual({ he: 1, en: 1, other: 1, all: 3 });
  });

  it("filters by language and search, then sorts", () => {
    const sort = { sortBy: "clicks" as const, sortOrder: "desc" as const };
    expect(
      filterAndSortGscRows(data, sort, "all", "", {}).map((r) => r.keyword),
    ).toEqual(["shoes", "נעליים", "123"]);
    expect(
      filterAndSortGscRows(data, sort, "he", "", {}).map((r) => r.keyword),
    ).toEqual(["נעליים"]);
    expect(filterAndSortGscRows(data, sort, "all", "SHO", {})).toHaveLength(1);
  });

  it("puts queries outside the Top 20 last when sorting by rank", () => {
    const sort = { sortBy: "position" as const, sortOrder: "asc" as const };
    expect(
      filterAndSortGscRows(data, sort, "all", "", {}).map((r) => r.keyword),
    ).toEqual(["shoes", "נעליים", "123"]);
  });
});
