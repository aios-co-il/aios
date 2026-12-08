import type { ResultLeadTypeMaps } from "./resultLeadTypes.ts";

/** The fields of a synced insight row the mixed-campaign roll-up reads and sets. */
type LeadRow = {
  date: string;
  entity_level?: string;
  campaign_id: string;
  adset_id?: string;
  leads: number;
  spend: number;
  cost_per_lead: number;
  results: number | null;
  result_kind: string | null;
};

/**
 * A campaign whose ad sets optimize for different events has no single Result
 * in Ads Manager ("mixed"). Its campaign row then counts the sum of its ad set
 * rows, each counted by its own Result, instead of the pixel Lead fallback
 * (a sales-day campaign stored page views as leads). Only campaigns
 * without a campaign-wide Result and with at least one resolved ad set change.
 * `results` follows only when it counts leads: a conversations or other Result
 * is not a lead count. Rows are updated in place.
 */
export function rollUpMixedCampaignLeads(
  rows: Array<LeadRow>,
  resultLeadTypes: ResultLeadTypeMaps,
): void {
  const adsetLeads = new Map<string, { leads: number; resolved: boolean }>();
  for (const row of rows) {
    if (row.entity_level !== "adset" || !row.adset_id) {
      continue;
    }
    if (resultLeadTypes.byCampaign[row.campaign_id]) {
      continue;
    }
    const key = `${row.campaign_id}|${row.date}`;
    const total = adsetLeads.get(key) ?? { leads: 0, resolved: false };
    total.leads += row.leads;
    total.resolved ||= Boolean(resultLeadTypes.byAdset[row.adset_id]);
    adsetLeads.set(key, total);
  }
  for (const row of rows) {
    if (row.entity_level !== "campaign") {
      continue;
    }
    const total = adsetLeads.get(`${row.campaign_id}|${row.date}`);
    if (!total?.resolved) {
      continue;
    }
    row.leads = total.leads;
    row.cost_per_lead = total.leads > 0 ? row.spend / total.leads : 0;
    if (row.result_kind === "leads") {
      row.results = total.leads > 0 ? total.leads : null;
    }
  }
}
