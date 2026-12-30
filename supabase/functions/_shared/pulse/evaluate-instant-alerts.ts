import { withoutWatchedRepeats } from "./account-watch-overlap.ts";
import { criticalOnlyRules, parsePulseAlertRules } from "./alert-rules.ts";
import { campaignExceptionCandidates } from "./campaign-exception-alerts.ts";
import {
  cplSpikeCandidate,
  noContactCandidate,
} from "./client-alert-candidates.ts";
import {
  disconnectAlertCandidates,
  type OpenIntegrationDisconnect,
} from "./connection-disconnects.ts";
import { clientConnectionCandidate } from "./connection-loss.ts";
import type {
  CriticalIssueLike,
  PulseInstantAlertCandidate,
  PulseSnapshotAlertInput,
} from "./instant-alert-types.ts";
import { reportOffSpendingCandidates } from "./report-off-spending.ts";

/** Every instant alert the org's rules raise for this run's snapshots. */
export function evaluatePulseInstantAlerts(
  snapshots: Array<PulseSnapshotAlertInput>,
  criticalIssues: Array<CriticalIssueLike>,
  rulesInput: unknown,
  nowMs = Date.now(),
  disconnects: Array<OpenIntegrationDisconnect> = [],
  tenantSlug: string | null = null,
): Array<PulseInstantAlertCandidate> {
  const rules = criticalOnlyRules(parsePulseAlertRules(rulesInput));
  if (!rules.instant_wa_enabled) {
    return [];
  }

  // The org's lost connections lead the connection section (AIO-342).
  const candidates: Array<PulseInstantAlertCandidate> =
    rules.disconnected_enabled
      ? disconnectAlertCandidates(disconnects, tenantSlug)
      : [];
  const criticalByClient = new Map<string, Array<CriticalIssueLike>>();
  for (const issue of criticalIssues) {
    const list = criticalByClient.get(issue.clientId) || [];
    list.push(issue);
    criticalByClient.set(issue.clientId, list);
  }

  for (const snapshot of snapshots) {
    const clientName = snapshot.client_name?.trim() || "לקוח";
    const campaignBreakdown = Array.isArray(snapshot.campaign_breakdown)
      ? snapshot.campaign_breakdown
      : [];

    // Campaign exceptions are never critical (instant_wa_critical_only).
    const exceptionRows = rules.instant_wa_critical_only
      ? []
      : campaignBreakdown;
    candidates.push(
      ...campaignExceptionCandidates(snapshot, clientName, exceptionRows),
    );

    if (rules.report_off_spending_enabled) {
      candidates.push(...reportOffSpendingCandidates(snapshot, clientName));
    }

    if (rules.no_contact_enabled) {
      const noContact = noContactCandidate(
        snapshot,
        clientName,
        rules.no_contact_days ?? 14,
        nowMs,
      );
      if (noContact) {
        candidates.push(noContact);
      }
    }

    // Legacy snapshots do not have campaign evidence. Once campaign_breakdown
    // exists, target-aware campaign exceptions replace raw CPL-spike alerts.
    if (rules.cpl_spike_enabled && campaignBreakdown.length === 0) {
      const spike = cplSpikeCandidate(
        snapshot,
        clientName,
        rules.cpl_spike_pct ?? 50,
      );
      if (spike) {
        candidates.push(spike);
      }
    }

    if (rules.disconnected_enabled) {
      candidates.push(
        ...withoutWatchedRepeats(
          criticalByClient.get(snapshot.client_id) || [],
          snapshot.account_watcher_ids ?? [],
          (issues) =>
            clientConnectionCandidate(
              snapshot,
              clientName,
              issues,
              rules.instant_wa_critical_only === true,
            ),
        ),
      );
    }
  }

  return candidates;
}
