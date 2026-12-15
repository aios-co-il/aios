import { trackedPhraseRank } from "@/lib/gscPosition";
import type { GscKeywordData, GscLangFilter } from "./gscTypes";

const HEBREW_REGEX = /[֐-׿]/;
const ENGLISH_REGEX = /[A-Za-z]/;

/** Options trackedPhraseRank uses to decide the rank shown for a query. */
export type GscRankOptions = Parameters<typeof trackedPhraseRank>[2];

/** Column the queries table sorts by, and its direction. */
export interface GscQuerySort {
  sortBy: keyof GscKeywordData;
  sortOrder: "asc" | "desc";
}

/** Count of Hebrew, English and other queries. */
export function countGscLangs(data: Array<GscKeywordData>) {
  let he = 0,
    en = 0,
    other = 0;
  for (const row of data) {
    const k = row.keyword || "";
    if (HEBREW_REGEX.test(k)) {
      he++;
    } else if (ENGLISH_REGEX.test(k)) {
      en++;
    } else {
      other++;
    }
  }
  return { he, en, other, all: data.length };
}

/** True when the query is in the chosen language. */
function matchesLang(keyword: string, lang: GscLangFilter): boolean {
  if (lang === "he") {
    return HEBREW_REGEX.test(keyword);
  }
  if (lang === "en") {
    return ENGLISH_REGEX.test(keyword) && !HEBREW_REGEX.test(keyword);
  }
  return true;
}

/** Rank shown for a query, or null when it is not in the Top 20. */
export function shownGscRank(
  row: GscKeywordData,
  rankOpts: GscRankOptions,
): number | null {
  return (
    trackedPhraseRank(row.keyword, row.position, rankOpts)?.position ?? null
  );
}

/** Compares two rows by shown rank; rows without one go last. */
function compareByRank(
  a: GscKeywordData,
  b: GscKeywordData,
  sortOrder: GscQuerySort["sortOrder"],
  rankOpts: GscRankOptions,
): number {
  const aShown = shownGscRank(a, rankOpts);
  const bShown = shownGscRank(b, rankOpts);
  if (aShown == null && bShown == null) {
    return 0;
  }
  if (aShown == null) {
    return 1;
  }
  if (bShown == null) {
    return -1;
  }
  return sortOrder === "desc" ? bShown - aShown : aShown - bShown;
}

/** Filters by language and search text, then sorts. */
export function filterAndSortGscRows(
  data: Array<GscKeywordData>,
  { sortBy, sortOrder }: GscQuerySort,
  langFilter: GscLangFilter,
  searchFilter: string,
  rankOpts: GscRankOptions,
): Array<GscKeywordData> {
  let filtered = data;
  if (langFilter !== "all") {
    filtered = filtered.filter((row) =>
      matchesLang(row.keyword || "", langFilter),
    );
  }
  if (searchFilter.trim()) {
    const q = searchFilter.toLowerCase();
    filtered = filtered.filter((row) => row.keyword.toLowerCase().includes(q));
  }
  return filtered.slice().sort((a, b) => {
    if (sortBy === "position") {
      return compareByRank(a, b, sortOrder, rankOpts);
    }
    const aVal = a[sortBy] as number;
    const bVal = b[sortBy] as number;
    return sortOrder === "desc" ? bVal - aVal : aVal - bVal;
  });
}

/** Formats a count the Hebrew way. */
export function formatGscNumber(num: number): string {
  return new Intl.NumberFormat("he-IL").format(num);
}
