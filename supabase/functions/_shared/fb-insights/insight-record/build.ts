import type { AdsEntityLevel } from "../../ads-sync/levels.ts";
import { resolveDestinationType, type DestinationTypeMaps } from "../adsets.ts";
import type { AccountCustomConversions } from "../customConversionLeads.ts";
import { countNewFollowers } from "../followers.ts";
import { INSTAGRAM_FOLLOWS_FIELD } from "../instagramFollows.ts";
import type { ResultMetricMaps } from "../result-metric.ts";
import type { GraphInsight, CampaignStatus, InsightRecord } from "../types.ts";
import { insightActions } from "./action-counts.ts";
import { insightCampaignType } from "./campaign-type.ts";
import { commerceCounts } from "./commerce.ts";
import { engagementCounts } from "./engagement.ts";
import { leadSignals } from "./lead-signals.ts";
import { countInsightLeads } from "./leads.ts";
import { objectiveFlags } from "./objective-flags.ts";
import { insightResult } from "./results.ts";

/**
 * Build a single CRM InsightRecord from one Facebook insights row (one
 * campaign × day). `campaignStatuses` maps campaign_id → status/objective.
 * `resultLeadTypesByCampaign` (optional) maps campaign_id → the exact result
 * action_type(s) from `buildResultLeadTypeMap`; when present for a campaign it
 * is authoritative and makes leads match Ads Manager's "Results" exactly.
 * `resultLeadTypesByAdset` (optional, from `buildAdsetResultLeadTypeMap`) wins
 * for ad set and ad rows.
 */
export function buildInsightRecord(
  insight: GraphInsight,
  campaignStatuses: Record<string, CampaignStatus>,
  resultLeadTypesByCampaign: Record<string, Array<string>> = {},
  optimizationGoalsByCampaign: Record<string, string> = {},
  resultMetrics: ResultMetricMaps = { byCampaign: {}, byAdset: {} },
  destinationTypes: DestinationTypeMaps = { byCampaign: {}, byAdset: {} },
  customConversions: AccountCustomConversions | null = null,
  resultLeadTypesByAdset: Record<string, Array<string>> = {},
): InsightRecord {
  const actions = insightActions(insight);
  const signals = leadSignals(
    insight,
    actions,
    campaignStatuses,
    optimizationGoalsByCampaign,
    customConversions,
  );
  const leads = countInsightLeads(
    insight,
    actions,
    signals,
    { byCampaign: resultLeadTypesByCampaign, byAdset: resultLeadTypesByAdset },
    customConversions,
  );
  const commerce = commerceCounts(insight, actions);
  const campaignStatus = campaignStatuses[insight.campaign_id];
  const flags = objectiveFlags(
    String(campaignStatus?.objective || "").toUpperCase(),
  );
  const engagement = engagementCounts(insight, actions);
  const { optimizationUpper, callOptimized } = signals;
  const result = insightResult(
    insight,
    actions,
    { ...commerce, optimizationUpper, callOptimized, leads, flags, engagement },
    resultMetrics,
  );
  const campaignType = insightCampaignType(insight, actions, {
    leads,
    optimizationUpper,
    callOptimized,
    flags,
    commerce,
    engagement,
    configuredMetric: result.configuredMetric,
  });
  const entityLevel: AdsEntityLevel = insight.ad_id
    ? "ad"
    : insight.adset_id
      ? "adset"
      : "campaign";

  return {
    date: insight.date_start,
    entity_level: entityLevel,
    campaign_id: insight.campaign_id,
    campaign_name: insight.campaign_name,
    adset_id: insight.adset_id || undefined,
    adset_name: insight.adset_name || undefined,
    ad_id: insight.ad_id || undefined,
    ad_name: insight.ad_name || undefined,
    impressions: parseInt(insight.impressions ?? "") || 0,
    reach: parseInt(insight.reach ?? "") || 0,
    frequency: parseFloat(insight.frequency ?? "") || 0,
    clicks: parseInt(insight.clicks ?? "") || 0,
    link_clicks: engagement.linkClicks,
    conversations: engagement.conversations,
    video_views: engagement.videoViews,
    post_engagements: engagement.postEngagements,
    results: result.results,
    result_kind: result.resultKind,
    result_label: result.resultLabel,
    lp_or_form_views: commerce.lpOrFormViews,
    cpm: parseFloat(insight.cpm ?? "") || 0,
    ctr: parseFloat(insight.ctr ?? "") || 0,
    leads,
    form_leads: signals.formLeads,
    // Cost per lead — always spend / leads for accuracy (matches FB aggregation).
    cost_per_lead: leads > 0 ? commerce.spend / leads : 0,
    spend: parseFloat(insight.spend ?? "") || 0,
    purchases: commerce.purchases,
    purchase_value: commerce.purchaseValue,
    add_to_cart: commerce.addToCart,
    roas: commerce.roas,
    campaign_objective: campaignStatus?.objective || null,
    optimization_goal: signals.optimizationGoal,
    campaign_type: campaignType,
    new_followers: countNewFollowers(
      actions.sumByTypes,
      Number(insight[INSTAGRAM_FOLLOWS_FIELD]) || 0,
    ),
    destination_type: resolveDestinationType(insight, destinationTypes),
    effective_status: campaignStatus?.effective_status || null,
    configured_status: campaignStatus?.configured_status || null,
    updated_time: campaignStatus?.updated_time || null,
  };
}
