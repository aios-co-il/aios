import type { Json } from "../../_shared/database.types.ts";
import type { JsonObject } from "../json.ts";
import type { OrganicKeyword } from "./organic.ts";

/** The headline numbers of a report. */
export type Snapshot = {
  dr: Json | undefined;
  org_traffic: Json | undefined;
  org_keywords_total: Json | undefined;
  org_keywords_top3: Json | undefined;
  org_keywords_top10: Json | undefined;
  backlinks_live: Json | undefined;
  referring_domains: Json | undefined;
};

/**
 * The snapshot from the overview metrics, with the Top 3 / Top 10 counts
 * taken from the organic keywords list (up to 500 rows).
 */
export function buildSnapshot(
  m: JsonObject,
  organic: Array<OrganicKeyword>,
): Snapshot {
  return {
    dr: m.domain_rating,
    org_traffic: m.org_traffic ?? m.organic_traffic,
    org_keywords_total: m.org_keywords ?? m.organic_keywords,
    org_keywords_top3: organic.filter((k) => isRankedWithin(k.position, 3))
      .length,
    org_keywords_top10: organic.filter((k) => isRankedWithin(k.position, 10))
      .length,
    backlinks_live: m.backlinks,
    referring_domains: m.refdomains ?? m.referring_domains,
  };
}

/** True for a numeric position from 1 to `max`. */
function isRankedWithin(position: Json | undefined, max: number): boolean {
  return typeof position === "number" && position >= 1 && position <= max;
}

/**
 * Fills the snapshot's empty keyword counts from the final organic list,
 * which may be tracked keywords mirrored in.
 */
export function fillKeywordCounts(
  snapshot: Snapshot,
  organic: Array<OrganicKeyword | JsonObject>,
): void {
  if (organic.length === 0) {
    return;
  }
  const organicTop3 = organic.filter((k) => {
    const p = posOf(k);
    return p != null && p <= 3;
  }).length;
  const organicTop10 = organic.filter((k) => {
    const p = posOf(k);
    return p != null && p <= 10;
  }).length;
  if (!snapshot.org_keywords_total) {
    snapshot.org_keywords_total = organic.length;
  }
  if (!snapshot.org_keywords_top3) {
    snapshot.org_keywords_top3 = organicTop3;
  }
  if (!snapshot.org_keywords_top10) {
    snapshot.org_keywords_top10 = organicTop10;
  }
}

/** A row's position (or best position) when it is a rank of 1 or more. */
function posOf(k: { position?: Json; best_position?: Json }): number | null {
  const p = k?.position ?? k?.best_position;
  return typeof p === "number" && p >= 1 ? p : null;
}
