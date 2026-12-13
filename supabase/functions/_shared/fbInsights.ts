// Shared Facebook Insights → CRM record logic.
//
// Both `sync-facebook-insights` (manual "sync now") and
// `cron-sync-facebook-insights` (the scheduled job that populates the report)
// MUST use this single implementation so their lead-counting can never drift
// again. They previously diverged: the manual function was fixed to recognise
// `offsite_conversion.fb_pixel_custom.*` custom conversions (e.g. "NewLead",
// "Lead_Bidul") while the cron kept an older matcher that only caught the legacy
// `offsite_conversion.custom.*` prefix — so website-lead campaigns optimised on a
// custom conversion were silently counted as 0 leads in the synced report.
//
// The code lives in fb-insights/ by topic; this entry keeps the names the
// syncs and their tests import.

export {
  buildResultLeadTypeMap,
  buildResultLeadTypeMaps,
  CALL_OPTIMIZATION_GOALS,
  isCallOptimizationGoal,
  resolveResultLeadTypes,
} from "./fb-insights/resultLeadTypes.ts";
export type { CampaignStatus, InsightRecord } from "./fb-insights/types.ts";
export {
  FB_INSIGHTS_FIELD_KEYS,
  FB_INSIGHTS_FIELD_NAMES,
  FB_INSIGHTS_FIELD_TYPES,
} from "./fb-insights/fields.ts";
export {
  type CampaignResultMetric,
  RESULT_KIND_LABELS,
} from "./fb-insights/result-kinds.ts";
export {
  buildCampaignOptimizationGoalMap,
  buildResultMetricMaps,
  resolveCampaignResultMetric,
  type ResultMetricMaps,
} from "./fb-insights/result-metric.ts";
export {
  CALL_CLICK_FALLBACK_TYPES,
  CALL_PLACED_ACTION_PRIORITY,
  countCallLeads,
  LEAD_ACTION_TYPES,
} from "./fb-insights/lead-action-types.ts";
export { buildInsightRecord } from "./fb-insights/insight-record/build.ts";
export { fetchFacebookInsightsAtLevel } from "./fb-insights/level-insights.ts";
export { buildAllLevelInsightRecords } from "./fb-insights/all-levels.ts";
export {
  cachedLastMetaActivity,
  latestCampaignUpdatedTime,
} from "./fb-insights/campaign-activity.ts";
