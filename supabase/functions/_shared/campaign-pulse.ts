/**
 * Campaign-pulse helpers, now one file per topic under ./pulse/. This module
 * re-exports them so existing importers keep working; new code imports the
 * topic file directly.
 */
export {
  PULSE_CATEGORY_LABELS,
  buildPulseCategoryDigestLines,
  countPulseStatuses,
  filterPulseRowsByClientIds,
} from "./pulse/category-digest.ts";
export type { PulseStatusCounts } from "./pulse/category-digest.ts";
export {
  classifyCampaignPulseStatus,
  clientCampaignServices,
  effectiveIsEcommerce,
  tableMatchesServices,
} from "./pulse/classify.ts";
export type { ClassifyPulseInput } from "./pulse/classify.ts";
export {
  clientPerformance,
  pulseSurfacePrefersWhatsAppDigest,
} from "./pulse/client-performance.ts";
export {
  clientAdAccountIds,
  countStoppedCampaignsByClient,
  normalizeAdAccountId,
  selectPulseCriticalAlerts,
} from "./pulse/critical-alerts.ts";
export type {
  CampaignAlertLike,
  PulseAlertClient,
  PulseCriticalIssue,
} from "./pulse/critical-alerts.ts";
export {
  PULSE_DELIVERY_EXCLUDED_PHONE_SUFFIXES,
  PULSE_DELIVERY_EXCLUDED_RECIPIENT_NAMES,
  PULSE_DELIVERY_OWNER_EXCLUDED_TENANT_SLUGS,
  isPulseDeliveryExcludedPhone,
  isPulseDeliveryExcludedRecipient,
} from "./pulse/delivery-exclusions.ts";
export {
  computeGoalMetricsFromRecords,
  detectCampaignGoalMode,
  goalRecentRecordCount,
  goalTables,
} from "./pulse/goal-metrics.ts";
export type {
  CampaignGoal,
  CampaignGoalMode,
  GoalMetricBundle,
} from "./pulse/goal-metrics.ts";
export {
  expandSnapshotToGoalRows,
  expandSnapshotsToGoalRows,
  goalLabel,
} from "./pulse/goal-rows.ts";
export type {
  PulseCampaignBreakdownRow,
  PulseGoalRow,
} from "./pulse/goal-rows.ts";
export {
  buildHealthWhatsAppDigest,
  buildPulseDashboardAbsoluteUrl,
} from "./pulse/health-digest.ts";
export { worstPulseStatus } from "./pulse/status-rank.ts";
export {
  CAMPAIGN_SERVICES,
  CAMPAIGN_TABLE_TYPES,
  PULSE_CRITICAL_ALERT_TYPES,
  STALE_SYNC_MS,
  isSyncStale,
  pickFreshestTablePerPlatform,
  platformKey,
  platformLabel,
  resolveLastSyncAt,
} from "./pulse/sync-tables.ts";
export type { CampaignTableLike, PulseStatus } from "./pulse/sync-tables.ts";
export { buildPulseWhatsAppDigest } from "./pulse/whatsapp-digest.ts";
export {
  isEcommerceReportTable,
  reportTableGoal,
} from "./campaign-goal/table-goal.ts";
