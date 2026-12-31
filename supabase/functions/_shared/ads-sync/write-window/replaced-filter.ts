import { replacedRecordsFilter } from "../../report-sync-window.ts";
import { ADS_LEVELS, type AdsEntityLevel } from "../levels.ts";

/**
 * PostgREST `or` expression for the rows a run replaces: the window's days (see
 * replacedRecordsFilter), limited to the levels that were fetched. A row without
 * `entity_level` is a campaign row. With every level fetched it is the plain
 * date filter, so stray rows of any level are still swept.
 */
export function replacedLevelRecordsFilter(
  pruneStart: string,
  pruneEnd: string,
  levels: ReadonlyArray<AdsEntityLevel>,
): string {
  const dateFilter = replacedRecordsFilter(pruneStart, pruneEnd);
  const kept = ADS_LEVELS.filter((level) => levels.includes(level));
  if (kept.length === ADS_LEVELS.length) {
    return dateFilter;
  }
  if (!kept.length) {
    throw new Error("replacedLevelRecordsFilter: no levels");
  }
  const named = `data->>entity_level.in.(${kept.join(",")})`;
  const levelFilter = kept.includes("campaign")
    ? `or(data->>entity_level.is.null,${named})`
    : named;
  return `and(${levelFilter},or(${dateFilter}))`;
}
