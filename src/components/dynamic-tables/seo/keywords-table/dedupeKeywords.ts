import type { SeoKeyword } from "./seoKeyword";

const MERGE_FIELDS: Array<keyof SeoKeyword> = [
  "position",
  "position_prev_month",
  "position_3month",
  "position_yearly",
  "traffic",
  "volume",
  "kd",
  "cpc",
  "url",
  "gsc_clicks",
  "gsc_impressions",
  "gsc_ctr",
  "_position_source",
  "_source",
];

/** Best rank first, then more traffic, then more search volume. */
function compareVariants(a: SeoKeyword, b: SeoKeyword): number {
  const ap = a.position ?? Number.POSITIVE_INFINITY;
  const bp = b.position ?? Number.POSITIVE_INFINITY;
  if (ap !== bp) {
    return Number(ap) - Number(bp);
  }
  const at = Number(a.traffic ?? 0);
  const bt = Number(b.traffic ?? 0);
  if (at !== bt) {
    return bt - at;
  }
  return Number(b.volume ?? 0) - Number(a.volume ?? 0);
}

/**
 * One row per keyword (case-insensitive, rows without a keyword dropped): the
 * best-ranked variant, with its empty fields filled from the other variants.
 */
export function dedupeByKeyword(rows: Array<SeoKeyword>): Array<SeoKeyword> {
  const groups = new Map<string, Array<SeoKeyword>>();
  for (const r of rows) {
    const key = String(r?.keyword || "")
      .trim()
      .toLowerCase();
    if (!key) {
      continue;
    }
    const group = groups.get(key) ?? [];
    group.push(r);
    groups.set(key, group);
  }
  const out: Array<SeoKeyword> = [];
  for (const [, variants] of groups) {
    const sorted = [...variants].sort(compareVariants);
    const best = { ...sorted[0] };
    for (let i = 1; i < sorted.length; i++) {
      for (const f of MERGE_FIELDS) {
        fillMissingField(best, sorted[i], f);
      }
    }
    out.push(best);
  }
  return out;
}

/** Copy the same field from a lower-ranked variant when missing. */
function fillMissingField<K extends keyof SeoKeyword>(
  best: SeoKeyword,
  other: SeoKeyword,
  key: K,
) {
  if (
    (best[key] == null || best[key] === "") &&
    other[key] != null &&
    other[key] !== ""
  ) {
    best[key] = other[key];
  }
}
