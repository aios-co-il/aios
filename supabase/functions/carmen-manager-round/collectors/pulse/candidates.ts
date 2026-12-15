/**
 * Campaign exceptions of the latest pulse as manager-round findings. The
 * instant-alert planner decides what is an exception (alert_eligible), its
 * fingerprint and its line, so the round and the pulse dashboard agree; here
 * it runs with only campaign exceptions on.
 */
import {
  evaluatePulseInstantAlerts,
  type PulseAlertRules,
} from "../../../_shared/pulse-instant-alerts.ts";
import type { FindingCandidate } from "../types.ts";
import type { PulseSnapshot } from "./snapshots.ts";

/** Only campaign exceptions: every other instant rule belongs to the pulse run or another collector. */
const EXCEPTIONS_ONLY: PulseAlertRules = {
  instant_wa_enabled: true,
  instant_wa_critical_only: false,
  no_contact_enabled: false,
  cpl_spike_enabled: false,
  disconnected_enabled: false,
  report_off_spending_enabled: false,
};

/** One finding per exception campaign: spend without results, or off target. */
export function pulseFindings(
  snapshots: Array<PulseSnapshot>,
  now: Date,
): Array<FindingCandidate> {
  const byClient = new Map(snapshots.map((s) => [s.client_id, s]));
  return evaluatePulseInstantAlerts(
    snapshots,
    [],
    EXCEPTIONS_ONLY,
    now.getTime(),
  )
    .filter(
      (alert) => alert.rule_type === "campaign_exception" && alert.client_id,
    )
    .map((alert): FindingCandidate => {
      const snapshot = byClient.get(alert.client_id as string);
      const noResults = alert.evidence?.no_results_3d === true;
      return {
        kind: noResults ? "no_results_spend" : "kpi_exception",
        fingerprint: `client:${alert.client_id}:${alert.fingerprint}`,
        severity: "warning",
        client_id: alert.client_id,
        agency_id: snapshot?.agency_id ?? null,
        source_event_at: snapshot?.calculated_at ?? now.toISOString(),
        summary_he: alert.line,
        evidence: {
          ...alert.evidence,
          campaign_key: alert.campaign_key ?? null,
          pulse_calculated_at: snapshot?.calculated_at ?? null,
        },
        owner_user_id: null,
      };
    });
}
