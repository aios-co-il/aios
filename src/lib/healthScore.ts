/**
 * DMM Agency CRM — Health Score Engine
 *
 * Calculates a 0–100 health score for each client based on:
 *  - Communication status & recency
 *  - Performance (ads) trend (7d vs 30d)
 *  - SEO monthly status
 *
 * Also produces a list of active Flags and an overall traffic-light status.
 */
export { calculateHealthScore } from "./healthScore/calculateHealthScore";
export { getEffectiveStatus } from "./healthScore/effectiveStatus";
export {
  FLAG_LABELS,
  FLAG_COLORS,
  COMMUNICATION_STATUS_LABELS,
  COMMUNICATION_STATUS_COLORS,
  INTERACTION_TYPE_LABELS,
  SEO_STATUS_LABELS,
  SEO_STATUS_COLORS,
  OVERALL_STATUS_CONFIG,
  SERVICE_LABELS,
  TIER_COLORS,
} from "./healthScore/healthLabels";
export type {
  FlagKey,
  HealthInput,
  HealthResult,
  OverallStatus,
} from "./healthScore/healthTypes";
