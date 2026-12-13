import {
  buildAllLevelInsightRecords,
  buildCampaignOptimizationGoalMap,
  buildResultLeadTypeMaps,
  buildResultMetricMaps,
  type CampaignStatus,
} from "../../_shared/fbInsights.ts";
import {
  buildDestinationTypeMaps,
  fetchAdsets,
} from "../../_shared/fb-insights/adsets.ts";

/**
 * The account's insight rows at every level for the window, classified by
 * their ad sets' goals and destinations.
 */
export async function fetchInsightRecords(
  adAccountId: string,
  window: { sinceStr: string; untilStr: string },
  accessToken: string,
  campaignStatuses: Record<string, CampaignStatus>,
) {
  const adsets = await fetchAdsets(
    adAccountId,
    accessToken,
    "sync-facebook-ecommerce",
  );
  const campaignObjectives: Record<string, string | null | undefined> = {};
  for (const c of Object.values(campaignStatuses)) {
    campaignObjectives[c.id] = c.objective;
  }
  const result = await buildAllLevelInsightRecords(
    adAccountId,
    window.sinceStr,
    window.untilStr,
    accessToken,
    campaignStatuses,
    buildResultLeadTypeMaps(adsets, campaignObjectives),
    buildCampaignOptimizationGoalMap(adsets),
    buildResultMetricMaps(adsets),
    buildDestinationTypeMaps(adsets),
  );
  console.log(
    `[sync-facebook-ecommerce] synced ${result.records.length} rows`,
    result.levelCounts,
  );
  return result;
}
