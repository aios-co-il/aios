import { ADS_LEVELS, type AdsEntityLevel } from "../ads-sync/levels.ts";
import { type DestinationTypeMaps } from "./adsets.ts";
import { isProfileTraffic } from "./followers.ts";
import { fetchAccountCustomConversions } from "./customConversionLeads.ts";
import { rollUpMixedCampaignLeads } from "./mixedCampaignLeads.ts";
import { type ResultLeadTypeMaps } from "./resultLeadTypes.ts";
import {
  fetchInstagramFollows,
  INSTAGRAM_FOLLOWS_FIELD,
  instagramFollowsKey,
} from "./instagramFollows.ts";
import { fetchFacebookInsightsAtLevel } from "./level-insights.ts";
import type { ResultMetricMaps } from "./result-metric.ts";
import type { CampaignStatus, InsightRecord } from "./types.ts";
import { buildInsightRecord } from "./insight-record/build.ts";

/** Build CRM insight rows for campaign + ad set + ad levels (shared by manual + cron sync). */
export async function buildAllLevelInsightRecords(
  adAccountId: string,
  sinceStr: string,
  untilStr: string,
  accessToken: string,
  campaignStatuses: Record<string, CampaignStatus>,
  resultLeadTypes: ResultLeadTypeMaps,
  optimizationGoalsByCampaign: Record<string, string>,
  resultMetrics: ResultMetricMaps,
  destinationTypes: DestinationTypeMaps,
): Promise<{
  records: Array<InsightRecord>;
  levelCounts: Record<AdsEntityLevel, number>;
  /** Levels whose fetch failed, with the error. A failed level contributes no rows. */
  levelErrors: Partial<Record<AdsEntityLevel, string>>;
}> {
  if (!destinationTypes) {
    // CI runs the edge tests without type-checking (AIO-34), so a sync that
    // drops this argument in a merge would otherwise store destination_type =
    // null on every row. Fail before fetching or writing anything.
    throw new Error(
      "buildAllLevelInsightRecords: destinationTypes is required (buildDestinationTypeMaps)",
    );
  }
  const allRows: Array<InsightRecord> = [];
  const levelCounts: Record<AdsEntityLevel, number> = {
    campaign: 0,
    adset: 0,
    ad: 0,
  };
  const levelErrors: Partial<Record<AdsEntityLevel, string>> = {};
  const profileCampaignIds = profileTrafficCampaignIds(
    destinationTypes,
    optimizationGoalsByCampaign,
  );
  const customConversions = await fetchAccountCustomConversions(
    adAccountId,
    accessToken,
  );

  // The three levels are independent reads, so they run at once: a 30-day
  // manual sync of a large account no longer waits for them one after another
  // (Eco took 139 s of the 150 s limit). Rows keep the campaign, ad set, ad order.
  const levelRows = await Promise.all(
    ADS_LEVELS.map(async (level) => {
      try {
        const [raw, instagramFollows] = await Promise.all([
          fetchFacebookInsightsAtLevel(
            adAccountId,
            level,
            sinceStr,
            untilStr,
            accessToken,
          ),
          fetchInstagramFollows(
            adAccountId,
            level,
            sinceStr,
            untilStr,
            accessToken,
            profileCampaignIds,
          ),
        ]);
        levelCounts[level] = raw.length;
        console.log(`[fbInsights] level=${level} rows=${raw.length}`);
        return raw.map((insight) =>
          buildInsightRecord(
            {
              ...insight,
              [INSTAGRAM_FOLLOWS_FIELD]: instagramFollows.get(
                instagramFollowsKey(level, insight),
              ),
            },
            campaignStatuses,
            resultLeadTypes.byCampaign,
            optimizationGoalsByCampaign,
            resultMetrics,
            destinationTypes,
            customConversions,
            resultLeadTypes.byAdset,
          ),
        );
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        levelErrors[level] = message || "fetch failed";
        console.error(`[fbInsights] level=${level} fetch failed:`, message);
        return [];
      }
    }),
  );
  allRows.push(...levelRows.flat());
  // A failed ad set read (logged above) leaves mixed campaigns on the fallback.
  if (!levelErrors.adset) {
    rollUpMixedCampaignLeads(allRows, resultLeadTypes);
  }

  return { records: allRows, levelCounts, levelErrors };
}

/**
 * Campaigns that send people to a Page or Instagram profile: the only ones
 * whose follows the reports price, so the only ones the follows read asks for.
 */
function profileTrafficCampaignIds(
  destinationTypes: DestinationTypeMaps,
  optimizationGoalsByCampaign: Record<string, string>,
): Array<string> {
  const campaignIds = new Set([
    ...Object.keys(destinationTypes.byCampaign),
    ...Object.keys(optimizationGoalsByCampaign),
  ]);
  return [...campaignIds].filter((id) =>
    isProfileTraffic(
      destinationTypes.byCampaign[id],
      optimizationGoalsByCampaign[id],
    ),
  );
}
