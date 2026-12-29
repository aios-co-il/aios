import type { GraphInsight } from "./types.ts";
import type { AdsEntityLevel } from "../ads-sync/levels.ts";
import { fetchInsightsInChunks } from "./insightsChunks.ts";

const FB_INSIGHTS_BASE_FIELDS =
  "impressions,reach,frequency,clicks,inline_link_clicks,cpm,ctr,actions,action_values,conversions,cost_per_action_type,cost_per_conversion,spend";

/**
 * Facebook account insights for one hierarchy level, read in date chunks so a
 * large account's long first sync does not overload Meta (insightsChunks).
 */
export async function fetchFacebookInsightsAtLevel(
  adAccountId: string,
  level: AdsEntityLevel,
  sinceStr: string,
  untilStr: string,
  accessToken: string,
): Promise<Array<GraphInsight>> {
  const levelFields: Record<AdsEntityLevel, string> = {
    campaign: `campaign_id,campaign_name,${FB_INSIGHTS_BASE_FIELDS}`,
    adset: `campaign_id,campaign_name,adset_id,adset_name,${FB_INSIGHTS_BASE_FIELDS}`,
    ad: `campaign_id,campaign_name,adset_id,adset_name,ad_id,ad_name,${FB_INSIGHTS_BASE_FIELDS}`,
  };
  return await fetchInsightsInChunks<GraphInsight>(
    { since: sinceStr, until: untilStr },
    (chunk) =>
      `https://graph.facebook.com/v21.0/${adAccountId}/insights?level=${level}` +
      `&fields=${levelFields[level]}` +
      `&time_range={"since":"${chunk.since}","until":"${chunk.until}"}` +
      "&time_increment=1&use_unified_attribution_setting=true&limit=500" +
      `&access_token=${accessToken}`,
  );
}
