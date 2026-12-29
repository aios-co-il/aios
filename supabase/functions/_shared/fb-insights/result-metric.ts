import {
  dominantAdsetValueByCampaign,
  type GraphAdset,
  optimizesForPixelEvent,
} from "./adsets.ts";
import { extractPixelRuleEvent } from "./customConversionRules.ts";
import {
  type CampaignResultMetric,
  ECOMMERCE_RESULT_EVENTS,
  RESULT_KIND_LABELS,
} from "./result-kinds.ts";

/**
 * Resolve the ecommerce event a campaign/ad set is configured to optimize for.
 * Lead, messaging and custom-event results stay on the existing lead path.
 */
export function resolveCampaignResultMetric(
  promotedObject: GraphAdset["promoted_object"],
): CampaignResultMetric | null {
  const po = promotedObject || {};
  if (po.custom_conversion_id) {
    return null;
  }
  const cet = String(po.custom_event_type || "").toUpperCase();
  if (
    cet === "CONTENT_VIEW" &&
    (po.custom_event_str || extractPixelRuleEvent(po.pixel_rule))
  ) {
    return null;
  }
  const event = ECOMMERCE_RESULT_EVENTS[cet];
  if (!event) {
    return null;
  }
  return {
    kind: event.kind,
    label: RESULT_KIND_LABELS[event.kind],
    actionTypes: event.actionTypes,
  };
}

export interface ResultMetricMaps {
  byCampaign: Record<string, CampaignResultMetric>;
  byAdset: Record<string, CampaignResultMetric>;
}

/**
 * Map campaign and ad set ids to their configured ecommerce result metric.
 * A pixel event left in the promoted object of an ad set that optimizes for
 * something else (e.g. WhatsApp conversations) is not its Result.
 */
export function buildResultMetricMaps(
  adsets: Array<GraphAdset>,
): ResultMetricMaps {
  const maps: ResultMetricMaps = { byCampaign: {}, byAdset: {} };
  for (const adset of adsets || []) {
    const metric = optimizesForPixelEvent(adset?.optimization_goal)
      ? resolveCampaignResultMetric(adset?.promoted_object)
      : null;
    if (!metric) {
      continue;
    }
    const adsetId = String(adset?.id || "");
    const campaignId = String(adset?.campaign_id || "");
    if (adsetId) {
      maps.byAdset[adsetId] = metric;
    }
    if (campaignId && !maps.byCampaign[campaignId]) {
      maps.byCampaign[campaignId] = metric;
    }
  }
  return maps;
}

/** Pick the dominant ad-set optimization goal for each campaign. */
export function buildCampaignOptimizationGoalMap(
  adsets: Array<{
    campaign_id?: string | null;
    optimization_goal?: string | null;
  }>,
): Record<string, string> {
  return dominantAdsetValueByCampaign(
    adsets,
    (adset) => adset.optimization_goal,
  );
}
