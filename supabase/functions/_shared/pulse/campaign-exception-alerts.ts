import { noResultsFindingReason } from "./no-results-window.ts";
import {
  exceptionFiguresText,
  spentWithoutResults3d,
} from "./instant-alert-lines.ts";
import type {
  PulseInstantAlertCandidate,
  PulseSnapshotAlertInput,
} from "./instant-alert-types.ts";

/** One campaign row of a snapshot's breakdown. */
type CampaignRow = NonNullable<
  PulseSnapshotAlertInput["campaign_breakdown"]
>[number];

/** An alert for each campaign of `rows` the pulse marked alert-eligible. */
export function campaignExceptionCandidates(
  snapshot: PulseSnapshotAlertInput,
  clientName: string,
  rows: Array<CampaignRow>,
): Array<PulseInstantAlertCandidate> {
  const candidates: Array<PulseInstantAlertCandidate> = [];
  for (const campaign of rows) {
    if (campaign.alert_eligible !== true || !campaign.campaign_key) {
      continue;
    }
    const severity = Math.max(
      1,
      Math.abs(Number(campaign.trend_3d_pct) || 0),
      Math.abs(Number(campaign.trend_7d_pct) || 0),
    );
    // The no-results reason names the client's days; the fingerprint keeps
    // the default's text, so changing the days resends nothing.
    const fingerprint = [
      campaign.campaign_key,
      noResultsFindingReason(
        campaign.status_reason || "campaign_exception",
        campaign.no_results_days,
      ),
      campaign.target_kind || "no_target",
      campaign.target_value ?? "none",
    ].join(":");
    const campaignName = campaign.campaign_name || campaign.campaign_key;
    const statusReason = campaign.status_reason || "חריגה מתמשכת";
    candidates.push({
      client_id: snapshot.client_id,
      client_name: clientName,
      rule_type: "campaign_exception",
      campaign_key: campaign.campaign_key,
      fingerprint,
      severity_score: severity,
      evidence: campaignEvidence(campaign),
      line: [
        clientName,
        campaignName,
        statusReason,
        exceptionFiguresText(campaign),
      ].join(" — "),
    });
  }
  return candidates;
}

/** The figures an exception alert keeps as its evidence. */
function campaignEvidence(campaign: CampaignRow) {
  return {
    goal: campaign.goal || null,
    target_kind: campaign.target_kind || null,
    target_value: campaign.target_value ?? null,
    target_source: campaign.target_source ?? null,
    efficiency_3d: campaign.efficiency_3d ?? null,
    efficiency_7d: campaign.efficiency_7d ?? null,
    spend_3d: campaign.spend_3d ?? null,
    outcomes_3d: campaign.outcomes_3d ?? null,
    no_results_3d: spentWithoutResults3d(campaign),
    trend_3d_pct: campaign.trend_3d_pct ?? null,
    trend_7d_pct: campaign.trend_7d_pct ?? null,
    data_fresh_through: campaign.data_fresh_through ?? null,
    last_change_at: campaign.last_change_at ?? null,
  };
}
