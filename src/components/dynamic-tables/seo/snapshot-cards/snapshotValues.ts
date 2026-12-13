/* eslint-disable @typescript-eslint/no-explicit-any -- loose snapshot and keyword rows */
import { keywordTop20Rank } from "@/lib/gscPosition";

/** A value from a snapshot, trying each key variant in turn. */
export function getVal(
  obj: Record<string, any>,
  ...keys: Array<string>
): number | undefined {
  for (const k of keys) {
    if (obj[k] !== undefined && obj[k] !== null) {
      return obj[k];
    }
  }
  return undefined;
}

/** How many keywords rank between 1 and `maxPos`. */
export function countAtOrBelow(
  kws: Array<any> | undefined,
  maxPos: number,
): number {
  if (!Array.isArray(kws)) {
    return 0;
  }
  let n = 0;
  for (const kw of kws) {
    const rank =
      keywordTop20Rank(kw) ??
      keywordTop20Rank({
        position: kw?.best_position,
        gsc_position: kw?.gsc_position,
      });
    if (rank && rank.position >= 1 && rank.position <= maxPos) {
      n++;
    }
  }
  return n;
}

/** The lowercased, trimmed keyword of a row ("" when it has none). */
function keywordName(kw: any): string {
  return String(kw?.keyword || "")
    .toLowerCase()
    .trim();
}

/** Tracked keywords, then organic ones not already tracked, one row per keyword. */
export function mergeLiveKeywords(
  trackedKeywords: Array<any> | undefined,
  organicKeywords: Array<any> | undefined,
): Array<any> {
  const mergedByKw = new Map<string, any>();
  for (const kw of trackedKeywords || []) {
    const name = keywordName(kw);
    if (name) {
      mergedByKw.set(name, kw);
    }
  }
  for (const kw of organicKeywords || []) {
    const name = keywordName(kw);
    if (name && !mergedByKw.has(name)) {
      mergedByKw.set(name, kw);
    }
  }
  return Array.from(mergedByKw.values());
}
