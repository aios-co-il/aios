import { numericMetric } from "../keyword-metrics.ts";
import type { Json } from "../../_shared/database.types.ts";
import { ahrefsHeaders } from "../domain.ts";
import { type JsonObject, jsonObjects } from "../json.ts";
import type { OverviewTarget } from "./overview.ts";

/** An organic keyword as reports store it. */
export type OrganicKeyword = {
  keyword: Json | undefined;
  position: Json;
  traffic: Json;
  volume: Json | undefined;
  kd: Json | undefined;
  cpc: Json | undefined;
  url: Json;
};

/**
 * The domain's top organic keywords (up to 500) with the target settings the
 * overview answered with; the www. host when the bare one has none.
 */
export async function fetchDomainOrganicKeywords(
  apiKey: string,
  domain: string,
  country: string,
  target: OverviewTarget,
): Promise<Array<OrganicKeyword>> {
  let organic = await fetchOrganicKeywords(apiKey, domain, country, target);
  if (organic.length === 0 && !domain.startsWith("www.")) {
    const wwwRows = await fetchOrganicKeywords(
      apiKey,
      `www.${domain}`,
      country,
      target,
    );
    if (wwwRows.length > 0) {
      organic = wwwRows;
    }
  }
  return organic;
}

/** One Site Explorer organic-keywords call; failures answer no rows. */
async function fetchOrganicKeywords(
  apiKey: string,
  host: string,
  country: string,
  target: OverviewTarget,
): Promise<Array<OrganicKeyword>> {
  const kwUrl = `https://api.ahrefs.com/v3/site-explorer/organic-keywords?target=${encodeURIComponent(host)}&date=${target.date}&country=${country}&protocol=${target.protocol}&mode=${target.mode}&output=json&limit=500&select=keyword,volume,keyword_difficulty,cpc,sum_traffic,best_position,best_position_url`;
  const kwRes = await fetch(kwUrl, { headers: ahrefsHeaders(apiKey) });
  if (!kwRes.ok) {
    console.warn(
      `Ahrefs organic-keywords fetch failed for ${host}:`,
      await kwRes.text(),
    );
    return [];
  }
  const kwJson = await kwRes.json();
  return jsonObjects(kwJson?.keywords || []).map(mapOrganicRow);
}

/**
 * An organic-keywords row in the stored shape. Ahrefs v3 answers
 * best_position / sum_traffic, not position / traffic.
 */
function mapOrganicRow(k: JsonObject): OrganicKeyword {
  return {
    keyword: k.keyword,
    position: k.best_position ?? k.position ?? null,
    traffic: k.sum_traffic ?? k.traffic ?? 0,
    volume: numericMetric(k.volume),
    kd: numericMetric(k.keyword_difficulty),
    cpc: numericMetric(k.cpc),
    url: k.best_position_url ?? k.url ?? "",
  };
}

/** Tracked keywords mirrored as organic rows, for a domain Site Explorer has no rows for. */
export function organicFromTracked(
  tracked: Array<JsonObject>,
): Array<OrganicKeyword> {
  return tracked.map((k) => ({
    keyword: k.keyword,
    position: k.position ?? k.best_position ?? null,
    traffic: k.traffic ?? 0,
    volume: numericMetric(k.volume),
    kd: numericMetric(k.kd),
    cpc: numericMetric(k.cpc),
    url: k.url ?? "",
  }));
}
