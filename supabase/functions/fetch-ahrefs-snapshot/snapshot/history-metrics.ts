import { ahrefsHeaders } from "../domain.ts";
import { METRICS_SELECT, metricsOf, type OverviewTarget } from "./overview.ts";

/**
 * The domain's metrics about 3 and 12 months before the report date, each
 * from the first of 15 days back that Ahrefs has; null when none.
 */
export async function fetchComparisons(
  apiKey: string,
  domain: string,
  target: OverviewTarget,
) {
  const anchor3m = new Date(target.date);
  anchor3m.setUTCMonth(anchor3m.getUTCMonth() - 3);
  const anchor12m = new Date(target.date);
  anchor12m.setUTCFullYear(anchor12m.getUTCFullYear() - 1);

  const [snap3m, snap12m] = await Promise.all([
    fetchHistoricalMetrics(apiKey, domain, target, anchor3m),
    fetchHistoricalMetrics(apiKey, domain, target, anchor12m),
  ]);
  return { "3_months": snap3m, "12_months": snap12m };
}

/** The metrics of the first day Ahrefs has, from `anchor` back 14 days. */
async function fetchHistoricalMetrics(
  apiKey: string,
  domain: string,
  target: OverviewTarget,
  anchor: Date,
) {
  for (let i = 0; i <= 14; i++) {
    const d = new Date(anchor);
    d.setUTCDate(d.getUTCDate() - i);
    const ds = d.toISOString().split("T")[0];
    const url = `https://api.ahrefs.com/v3/site-explorer/metrics?target=${encodeURIComponent(domain)}&date=${ds}&protocol=${target.protocol}&mode=${target.mode}&output=json&volume_mode=monthly&select=${METRICS_SELECT}`;
    const r = await fetch(url, { headers: ahrefsHeaders(apiKey) });
    if (r.ok) {
      const mm = metricsOf(await r.json());
      return {
        date: ds,
        dr: mm.domain_rating,
        org_traffic: mm.org_traffic ?? mm.organic_traffic,
        org_keywords_total: mm.org_keywords ?? mm.organic_keywords,
        backlinks_live: mm.backlinks,
        referring_domains: mm.refdomains ?? mm.referring_domains,
      };
    }
  }
  return null;
}
