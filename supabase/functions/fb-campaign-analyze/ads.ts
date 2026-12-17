import type { Ad, readAdLists } from "./response.ts";

type AdMetrics = {
  spend: number;
  leads: number;
  impressions: number;
  clicks: number;
  cpl: number | null;
};
type AdLists = ReturnType<typeof readAdLists>;
import { leadsFromActions } from "./metrics.ts";

/** One ad with its last-7-day spend, leads and cost per lead. */
export type AdRow = {
  ad_id: Ad["id"];
  ad_name: Ad["id"];
  status: Ad["id"];
  effective_status: Ad["id"];
  spend_7d: number;
  leads_7d: number;
  cpl_7d: number | null;
  impressions_7d: number;
  clicks_7d: number;
};

/** Last-7-day metrics per ad id from the ad-level insights answer. */
function metricsByAdId(
  adInsightsJson: AdLists["adInsightsJson"],
): Map<string, AdMetrics> {
  const metricsByAd = new Map<string, AdMetrics>();
  for (const row of adInsightsJson?.data || []) {
    const leads = leadsFromActions(row.actions || []);
    const spend = Number(row.spend || 0);
    metricsByAd.set(String(row.ad_id), {
      spend,
      leads,
      impressions: Number(row.impressions || 0),
      clicks: Number(row.clicks || 0),
      cpl: leads > 0 ? Number((spend / leads).toFixed(2)) : null,
    });
  }
  return metricsByAd;
}

/** The campaign's ads with their metrics, cheapest cost per lead first. */
export function buildAdRows(
  adsJson: AdLists["adsJson"],
  adInsightsJson: AdLists["adInsightsJson"],
): Array<AdRow> {
  const adsMeta = Array.isArray(adsJson?.data) ? adsJson.data : [];
  const metricsByAd = metricsByAdId(adInsightsJson);
  return adsMeta
    .map((ad) => {
      const m = metricsByAd.get(String(ad.id)) || {
        spend: 0,
        leads: 0,
        impressions: 0,
        clicks: 0,
        cpl: null,
      };
      return {
        ad_id: ad.id,
        ad_name: ad.name,
        status: ad.status,
        effective_status: ad.effective_status,
        spend_7d: m.spend,
        leads_7d: m.leads,
        cpl_7d: m.cpl,
        impressions_7d: m.impressions,
        clicks_7d: m.clicks,
      };
    })
    .sort((a, b) => (a.cpl_7d ?? 999999) - (b.cpl_7d ?? 999999));
}
