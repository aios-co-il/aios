/* eslint-disable @typescript-eslint/no-explicit-any -- loose snapshot rows */
import { prng } from "@/components/dynamic-tables/category-sync/categorySyncCases.test-fixture";

/** Picks one item of `list`. */
function pickOf<T>(r: () => number, list: Array<T>): T {
  return list[Math.floor(r() * list.length)];
}

const KEYS = [
  "domain_rating",
  "dr",
  "org_traffic",
  "org_keywords_top3",
  "org_keywords_top20",
  "org_keywords_total",
  "referring_domains",
  "referring_domains_all_time",
  "backlinks_live",
  "backlinks_all_time",
];

/** A snapshot row with some keys set, some null and some missing. */
function snapshotRow(r: () => number): Record<string, any> {
  const row: Record<string, any> = {};
  for (const k of KEYS) {
    const v = pickOf(r, [undefined, undefined, null, 0, 7, 1234567, "12"]);
    if (v !== undefined) {
      row[k] = v;
    }
  }
  return row;
}

/** One keyword row with Ahrefs and Search Console positions. */
function keywordRow(r: () => number): any {
  return {
    keyword: pickOf(r, ["Alpha", "alpha ", "beta", "", null, "גמא"]),
    position: pickOf(r, [undefined, null, 1, 3, 4, 15, 20, 21, 46]),
    best_position: pickOf(r, [undefined, 2, 19, 30]),
    gsc_position: pickOf(r, [undefined, null, 2.4, 7.2, 20.4]),
    _source: pickOf(r, [undefined, undefined, "gsc"]),
  };
}

/** One seeded set of props. */
export function makeSnapshotCardsCase(seed: number): any {
  const r = prng(seed * 2741 + 9);
  /** `n` keyword rows. */
  function kws(n: number) {
    return Array.from({ length: n }, () => keywordRow(r));
  }
  return {
    snapshot: snapshotRow(r),
    prevMonth: snapshotRow(r),
    campaignStart: snapshotRow(r),
    gaOrganicSessions: pickOf(r, [undefined, null, 0, 4321]),
    gaOrganicSessionsPrev: pickOf(r, [undefined, null, 100]),
    trackedKeywords: pickOf(r, [undefined, null, [], kws(3), kws(8)]),
    organicKeywords: pickOf(r, [undefined, "x", [], kws(4), kws(10)]),
  };
}
