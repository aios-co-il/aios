import {
  readCampaign,
  readInsights,
  readAdLists,
  type Campaign,
  type Insights,
} from "./response.ts";
const GRAPH = "https://graph.facebook.com/v21.0";
const INSIGHT_FIELDS =
  "spend,impressions,clicks,ctr,cpc,cpm,frequency,actions,cost_per_action_type";

/** The campaign's settings and status from the Graph API. */
export async function fetchCampaign(
  campaign_id: string,
  token: string,
): Promise<Campaign> {
  const metaRes = await fetch(
    `${GRAPH}/${campaign_id}?fields=id,name,status,effective_status,daily_budget,lifetime_budget,objective,issues_info&access_token=${token}`,
  );
  return readCampaign(await metaRes.json());
}

/** The campaign's first insights row for one date preset, or null. */
export async function fetchInsights(
  campaign_id: string,
  token: string,
  date_preset: string,
): Promise<Insights | null> {
  const r = await fetch(
    `${GRAPH}/${campaign_id}/insights?fields=${INSIGHT_FIELDS}&date_preset=${date_preset}&access_token=${token}`,
  );
  const j = await r.json();
  return readInsights(j);
}

/** The campaign's ads, then their last-7-day insights, as Graph answers them. */
export async function fetchAdRows(
  campaign_id: string,
  token: string,
): Promise<ReturnType<typeof readAdLists>> {
  const adsRes = await fetch(
    `${GRAPH}/${campaign_id}/ads?fields=id,name,effective_status,status&limit=200&access_token=${token}`,
  );
  const adsJson = await adsRes.json();
  const adInsightsRes = await fetch(
    `${GRAPH}/${campaign_id}/insights?level=ad&date_preset=last_7d&fields=ad_id,ad_name,spend,actions,impressions,clicks&limit=200&access_token=${token}`,
  );
  const adInsightsJson = await adInsightsRes.json();
  return readAdLists(adsJson, adInsightsJson);
}
