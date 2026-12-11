import { googleAdContent } from "../ad-content.ts";
import type { GoogleAdsRecord } from "../record.ts";

/** A searchStream batch; Google's JSON is read field by field below. */
// deno-lint-ignore no-explicit-any
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- untyped Google Ads API rows
export type GaqlBatch = { results?: Array<any> };

/** The report rows of a searchStream answer at one entity level. */
export function parseGaqlResults(
  batchesArr: Array<GaqlBatch>,
  entityLevel: "campaign" | "adset" | "ad",
): Array<GoogleAdsRecord> {
  const parsed: Array<GoogleAdsRecord> = [];
  for (const batch of batchesArr) {
    for (const result of batch.results || []) {
      const costMicros = parseInt(result.metrics?.costMicros || "0");
      const cost = costMicros / 1000000;
      const conversions = parseFloat(result.metrics?.conversions || "0");
      const conversionsValue = parseFloat(
        result.metrics?.conversionsValue || "0",
      );
      const allConversions = parseFloat(result.metrics?.allConversions || "0");
      const allConversionsValue = parseFloat(
        result.metrics?.allConversionsValue || "0",
      );
      const roas = cost > 0 ? conversionsValue / cost : 0;
      parsed.push({
        entity_level: entityLevel,
        date: result.segments?.date || "",
        campaign_id: result.campaign?.id || "",
        campaign_name: result.campaign?.name || "",
        campaign_channel_type:
          result.campaign?.advertisingChannelType || undefined,
        bidding_strategy_type:
          result.campaign?.biddingStrategyType || undefined,
        adset_id: result.adGroup?.id || undefined,
        adset_name: result.adGroup?.name || undefined,
        ad_id: result.adGroupAd?.ad?.id || undefined,
        ad_name: result.adGroupAd?.ad?.name || undefined,
        impressions: parseInt(result.metrics?.impressions || "0"),
        clicks: parseInt(result.metrics?.clicks || "0"),
        ctr: parseFloat(result.metrics?.ctr || "0") * 100,
        cpc: parseInt(result.metrics?.averageCpc || "0") / 1000000,
        cost,
        conversions,
        conversions_value: conversionsValue,
        all_conversions: allConversions,
        all_conversions_value: allConversionsValue,
        cost_per_conversion:
          parseInt(result.metrics?.costPerConversion || "0") / 1000000,
        roas: Math.round(roas * 100) / 100,
        // The ad's copy, for the report's ad card; ad rows only.
        ...(entityLevel === "ad" ? googleAdContent(result.adGroupAd?.ad) : {}),
      });
    }
  }
  return parsed;
}
