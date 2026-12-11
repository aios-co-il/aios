/**
 * Instant WhatsApp alerts from campaign pulse snapshots.
 * Everyone the organization's Carmen reports to, its owners and agency owners,
 * and the team managers of the client's agency receive the run's alerts
 * (deduped), as one message per phone per run.
 *
 * The code lives in pulse/; this entry keeps its importers' paths.
 */
export {
  DEFAULT_PULSE_ALERT_RULES,
  parsePulseAlertRules,
  type PulseAlertRules,
  type PulseAlertRuleType,
} from "./pulse/alert-rules.ts";
export {
  deliverInstantPulseAlerts,
  type InstantPulseAlertsInput,
} from "./pulse/deliver-instant-alerts.ts";
export { evaluatePulseInstantAlerts } from "./pulse/evaluate-instant-alerts.ts";
export type {
  CriticalIssueLike,
  PulseInstantAlertCandidate,
  PulseSnapshotAlertInput,
  QueueWhatsApp,
} from "./pulse/instant-alert-types.ts";
