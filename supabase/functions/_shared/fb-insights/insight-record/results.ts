import type { GraphInsight } from "../types.ts";
import {
  RESULT_KIND_LABELS,
  type CampaignResultMetric,
} from "../result-kinds.ts";
import type { ResultMetricMaps } from "../result-metric.ts";
import type { InsightActions } from "./action-counts.ts";
import type { EngagementCounts } from "./engagement.ts";
import type { ObjectiveFlags } from "./objective-flags.ts";

/** Everything the row's "Result" column is chosen from. */
export type ResultInputs = {
  optimizationUpper: string;
  callOptimized: boolean;
  leads: number;
  purchases: number;
  landingPageViews: number;
  flags: ObjectiveFlags;
  engagement: EngagementCounts;
};

/** The row's Result, what it counts and its Hebrew label. */
export type InsightResult = {
  results: number | null;
  resultKind: string | null;
  resultLabel: string | null;
  configuredMetric: CampaignResultMetric | undefined;
};

/**
 * Ads Manager's "Result": the ad set's configured event when it has one,
 * otherwise a guess from the optimization goal and objective.
 */
export function insightResult(
  insight: GraphInsight,
  { sumByTypes }: InsightActions,
  input: ResultInputs,
  resultMetrics: ResultMetricMaps,
): InsightResult {
  let { results, resultKind } = guessedResult(input);

  // The ad set's configured event is the campaign's real "Result" in Ads Manager
  // (e.g. a sales campaign optimized for Initiate Checkout), so it wins over the
  // objective-based guess above.
  const configuredMetric =
    (insight.adset_id && resultMetrics.byAdset[String(insight.adset_id)]) ||
    resultMetrics.byCampaign[String(insight.campaign_id || "")];
  if (configuredMetric) {
    results = Math.max(
      0,
      ...configuredMetric.actionTypes.map((type: string) => sumByTypes([type])),
    );
    resultKind = configuredMetric.kind;
  }
  const resultLabel = resultKind
    ? configuredMetric?.label || RESULT_KIND_LABELS[resultKind] || null
    : null;
  return { results, resultKind, resultLabel, configuredMetric };
}

/** The Result the optimization goal and objective point to. */
function guessedResult({
  optimizationUpper,
  callOptimized,
  leads,
  purchases,
  landingPageViews,
  flags,
  engagement,
}: ResultInputs): { results: number | null; resultKind: string | null } {
  if (optimizationUpper.includes("MESSAGE") || flags.isMessagingObjective) {
    return { results: engagement.conversations, resultKind: "conversations" };
  }
  if (callOptimized) {
    return { results: leads > 0 ? leads : null, resultKind: "leads" };
  }
  if (
    optimizationUpper.includes("THRUPLAY") ||
    optimizationUpper.includes("VIDEO")
  ) {
    return { results: engagement.videoViews, resultKind: "video_views" };
  }
  if (optimizationUpper.includes("ENGAGEMENT")) {
    return { results: engagement.postEngagements, resultKind: "engagements" };
  }
  if (
    optimizationUpper.includes("LINK_CLICK") ||
    optimizationUpper.includes("LANDING_PAGE") ||
    flags.isTrafficObjective
  ) {
    return optimizationUpper.includes("LANDING_PAGE")
      ? { results: landingPageViews, resultKind: "landing_page_views" }
      : { results: engagement.linkClicks, resultKind: "link_clicks" };
  }
  if (
    flags.isEcommerceObjective ||
    optimizationUpper.includes("PURCHASE") ||
    optimizationUpper.includes("VALUE")
  ) {
    return {
      results: purchases > 0 ? purchases : null,
      resultKind: "purchases",
    };
  }
  if (flags.isLeadObjective || optimizationUpper.includes("LEAD")) {
    return { results: leads > 0 ? leads : null, resultKind: "leads" };
  }
  return { results: null, resultKind: null };
}
