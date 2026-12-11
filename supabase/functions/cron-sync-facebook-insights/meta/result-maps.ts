import {
  buildDestinationTypeMaps,
  fetchAdsets,
} from "../../_shared/fb-insights/adsets.ts";
import {
  buildCampaignOptimizationGoalMap,
  buildResultLeadTypeMaps,
  buildResultMetricMaps,
  type CampaignStatus,
} from "../../_shared/fbInsights.ts";
import { SOURCE } from "../context.ts";

/** What each campaign's "Result" counts, from its ad sets. */
export type ResultMaps = {
  resultLeadTypes: ReturnType<typeof buildResultLeadTypeMaps>;
  optimizationGoals: ReturnType<typeof buildCampaignOptimizationGoalMap>;
  resultMetrics: ReturnType<typeof buildResultMetricMaps>;
  destinationTypes: ReturnType<typeof buildDestinationTypeMaps>;
};

/**
 * The ad sets' promoted_object gives the EXACT event each campaign is
 * optimized for (its "Result" in Ads Manager), e.g. the custom pixel event
 * "NewLead" rather than the broad fb_pixel_lead, so lead counts match
 * Facebook instead of inflating.
 */
export async function fetchResultMaps(
  adAccountId: string,
  accessToken: string,
  campaignStatuses: Record<string, CampaignStatus>,
): Promise<ResultMaps> {
  const adsets = await fetchAdsets(adAccountId, accessToken, SOURCE);
  const campaignObjectives: Record<string, string | null | undefined> = {};
  for (const c of Object.values(campaignStatuses)) {
    campaignObjectives[c.id] = c.objective;
  }
  return {
    resultLeadTypes: buildResultLeadTypeMaps(adsets, campaignObjectives),
    optimizationGoals: buildCampaignOptimizationGoalMap(adsets),
    resultMetrics: buildResultMetricMaps(adsets),
    destinationTypes: buildDestinationTypeMaps(adsets),
  };
}
