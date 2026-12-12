/* eslint-disable @typescript-eslint/no-explicit-any */
import { leadsFromActions } from "./metrics.ts";

/** One ad with its last-7-day spend, leads and cost per lead. */
export type AdRow = {
  ad_id: any;
  ad_name: any;
  status: any;
  effective_status: any;
  spend_7d: number;
  leads_7d: number;
  cpl_7d: number | null;
  impressions_7d: number;
  clicks_7d: number;
};

/** Last-7-day metrics per ad id from the ad-level insights answer. */
function metricsByAdId(adInsightsJson: any): Map<string, any> {
  const metricsByAd = new Map<string, any>();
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
export function buildAdRows(adsJson: any, adInsightsJson: any): Array<AdRow> {
  const adsMeta = Array.isArray(adsJson?.data) ? adsJson.data : [];
  const metricsByAd = metricsByAdId(adInsightsJson);
  return adsMeta
    .map((ad: any) => {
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
    .sort((a: any, b: any) => (a.cpl_7d ?? 999999) - (b.cpl_7d ?? 999999));
}
