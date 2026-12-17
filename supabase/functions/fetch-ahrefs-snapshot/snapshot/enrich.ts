import { numericMetric } from "../keyword-metrics.ts";
import { ahrefsHeaders } from "../domain.ts";
import type { Json } from "../../_shared/database.types.ts";
import { isJsonObject, type JsonObject, jsonObjects } from "../json.ts";
import type { OrganicKeyword } from "./organic.ts";

/** Volume, difficulty and CPC of one keyword. */
export type KeywordMetrics = { volume: Json; kd: Json; cpc: Json };

const BATCH = 100;

/**
 * Keywords Explorer metrics for (a) tracked keywords missing volume and
 * (b) every GSC keyword not already in the organic list, the keywords the
 * GSC and "ביטויים במעקב" tabs show. Tracked keywords are filled in place.
 * Failures are logged and leave what was found so far.
 */
export async function enrichKeywordMetrics(
  apiKey: string,
  country: string,
  organic: Array<OrganicKeyword>,
  tracked: Array<JsonObject>,
  gscKeywords: Array<string>,
): Promise<Record<string, KeywordMetrics>> {
  const metrics: Record<string, KeywordMetrics> = {};
  try {
    const haveVolume = organicWithVolume(organic);
    const needList = keywordsToEnrich(haveVolume, tracked, gscKeywords);
    console.log(
      `Ahrefs enrichment: organic_with_volume=${haveVolume.size} tracked=${tracked.length} gsc_in=${gscKeywords.length} to_enrich=${needList.length}`,
    );

    for (let i = 0; i < needList.length; i += BATCH) {
      const rows = await fetchOverviewBatch(
        apiKey,
        country,
        needList.slice(i, i + BATCH),
      );
      for (const r of rows ?? []) {
        const key = norm(r.keyword);
        if (!key) {
          continue;
        }
        metrics[key] = {
          volume: numericMetric(r.volume),
          kd: numericMetric(r.difficulty ?? r.keyword_difficulty),
          cpc: numericMetric(r.cpc),
        };
      }
    }

    backfillTracked(tracked, metrics);
  } catch (e) {
    console.warn(
      "keywords-explorer enrichment threw:",
      e instanceof Error ? e.message : String(e),
    );
  }
  return metrics;
}

/** A keyword as a lookup key: lower case, trimmed. */
function norm(s: unknown): string {
  return String(s || "")
    .toLowerCase()
    .trim();
}

/** The keys of organic keywords that already carry a volume. */
function organicWithVolume(organic: Array<OrganicKeyword>): Set<string> {
  const haveVolume = new Set<string>();
  for (const k of organic) {
    const key = norm(k.keyword);
    if (key && k.volume != null) {
      haveVolume.add(key);
    }
  }
  return haveVolume;
}

/** Tracked keywords without a usable volume, then GSC keywords, not in organic. */
function keywordsToEnrich(
  haveVolume: Set<string>,
  tracked: Array<JsonObject>,
  gscKeywords: Array<string>,
): Array<string> {
  const needSet = new Set<string>();
  for (const t of tracked) {
    const key = norm(t.keyword);
    if (!key || haveVolume.has(key)) {
      continue;
    }
    if (t.volume == null || t.volume === 0) {
      needSet.add(key);
    }
  }
  for (const key of gscKeywords) {
    if (!haveVolume.has(key)) {
      needSet.add(key);
    }
  }
  return Array.from(needSet);
}

/**
 * One Keywords Explorer overview batch: POST with a keywords array, then a
 * GET with comma-separated keywords when the POST fails. Null when both fail.
 */
async function fetchOverviewBatch(
  apiKey: string,
  country: string,
  batch: Array<string>,
): Promise<Array<JsonObject> | null> {
  const base = `https://api.ahrefs.com/v3/keywords-explorer/overview?country=${encodeURIComponent(country)}&select=${encodeURIComponent("keyword,volume,difficulty,cpc")}`;
  const res = await fetch(base, {
    method: "POST",
    headers: { ...ahrefsHeaders(apiKey), "Content-Type": "application/json" },
    body: JSON.stringify({ keywords: batch }),
  });
  if (res.ok) {
    return overviewRows(await res.json());
  }
  const errTxt = await res.text();
  console.warn(
    `keywords-explorer/overview failed: status=${res.status} body=${errTxt.slice(0, 300)}`,
  );
  const res2 = await fetch(
    `${base}&keywords=${encodeURIComponent(batch.join(","))}`,
    { headers: ahrefsHeaders(apiKey) },
  );
  if (!res2.ok) {
    console.warn(
      `keywords-explorer/overview GET also failed: status=${res2.status}`,
    );
    return null;
  }
  return overviewRows(await res2.json());
}

/** The keyword rows of an overview answer (`keywords` or `metrics`). */
function overviewRows(json: unknown): Array<JsonObject> {
  const body = isJsonObject(json) ? json : {};
  return jsonObjects(
    Array.isArray(body.keywords) ? body.keywords : body.metrics,
  );
}

/** Fills tracked keywords' missing volume, difficulty and CPC. */
function backfillTracked(
  tracked: Array<JsonObject>,
  metrics: Record<string, KeywordMetrics>,
): void {
  for (const t of tracked) {
    const m = metrics[norm(t.keyword)];
    if (m) {
      if (t.volume == null || t.volume === 0) {
        t.volume = m.volume ?? t.volume;
      }
      if (t.kd == null) {
        t.kd = m.kd;
      }
      if (t.cpc == null) {
        t.cpc = m.cpc;
      }
    }
  }
}
