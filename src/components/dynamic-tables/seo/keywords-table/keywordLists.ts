import { keywordDisplayPosition, keywordTop20Rank } from "@/lib/gscPosition";
import { normalizeKeywordPhrase } from "@/lib/seoKeywordRelevance";
import { dedupeByKeyword } from "./dedupeKeywords";
import type { SeoKeyword } from "./seoKeyword";

/** The normalized phrase of a row, the key relevance sets use. */
export function keywordKey(kw: SeoKeyword): string {
  return normalizeKeywordPhrase(String(kw.keyword || ""));
}

/**
 * Phrases marked relevant that the tracked list lacks, so they also show under
 * במעקב: the organic or GSC row when there is one, else a bare row.
 */
export function buildLocalExtraTracked(
  forceRelevant: Array<string>,
  tracked: Array<SeoKeyword>,
  organic: Array<SeoKeyword>,
): Array<SeoKeyword> {
  const trackedNames = new Set(tracked.map(keywordKey));
  const extras: Array<SeoKeyword> = [];
  for (const phrase of forceRelevant) {
    const key = normalizeKeywordPhrase(phrase);
    if (!key || trackedNames.has(key)) {
      continue;
    }
    const fromOrganic = organic.find((k) => keywordKey(k) === key);
    extras.push(
      fromOrganic
        ? { ...fromOrganic, _local_tracked: true }
        : { keyword: phrase, _local_tracked: true },
    );
  }
  return extras;
}

/** Tracked rows, then organic rows, then GSC-only rows, one row per keyword. */
export function mergeKeywordLists(
  tracked: Array<SeoKeyword>,
  keywords: Array<SeoKeyword>,
  gscOnlyKeywords: Array<SeoKeyword>,
): Array<SeoKeyword> {
  const all = [...tracked];
  const trackedNames = new Set(
    tracked.map((k) => String(k.keyword || "").toLowerCase()),
  );
  for (const kw of keywords) {
    if (!trackedNames.has(String(kw.keyword || "").toLowerCase())) {
      all.push(kw);
    }
  }
  const allNames = new Set(
    all.map((k) => String(k.keyword || "").toLowerCase()),
  );
  for (const kw of gscOnlyKeywords) {
    if (!allNames.has(String(kw.keyword || "").toLowerCase())) {
      all.push(kw);
    }
  }
  return dedupeByKeyword(all);
}

/** A copy sorted by display rank, unranked rows last. */
export function sortByPosition(rows: Array<SeoKeyword>): Array<SeoKeyword> {
  return [...rows].sort((a, b) => {
    const aPos =
      keywordDisplayPosition(a)?.position ?? Number.POSITIVE_INFINITY;
    const bPos =
      keywordDisplayPosition(b)?.position ?? Number.POSITIVE_INFINITY;
    return aPos - bPos;
  });
}

/** Rows ranked in the top 20, carrying the GSC rank when it is the one that counts. */
export function rankTop20(rows: Array<SeoKeyword>): Array<SeoKeyword> {
  const ranked = rows.flatMap((k) => {
    const rank = keywordTop20Rank(k);
    if (!rank) {
      return [];
    }
    const already =
      k.position === rank.position &&
      (rank.source !== "gsc" ||
        k._position_source === "gsc" ||
        k._source === "gsc");
    if (already) {
      return [k];
    }
    return [
      {
        ...k,
        position: rank.position,
        ahrefs_position: k.ahrefs_position ?? k.position,
        _position_source: "gsc" as const,
      },
    ];
  });
  return sortByPosition(ranked);
}

/** Rows with a current rank and a rank in `field`, sorted by display rank. */
export function rowsWithChange(
  rows: Array<SeoKeyword>,
  field: "position_3month" | "position_yearly" | "position_prev_month",
): Array<SeoKeyword> {
  return sortByPosition(
    rows.filter((k) => k.position != null && k[field] != null),
  );
}
