/* eslint-disable @typescript-eslint/no-explicit-any */
import { round } from "../context.ts";
import type { scoreClientRecords } from "./client-records.ts";
import type { clientFlagsOf, clientStatusOf } from "./client-status.ts";
import type { LastMetaChange } from "./meta-change.ts";

/** Everything one client's snapshot row is written from. */
export type SnapshotRowInput = {
  tenantId: string;
  client: any;
  now: Date;
  scored: Awaited<ReturnType<typeof scoreClientRecords>>;
  statuses: ReturnType<typeof clientStatusOf>;
  flags: ReturnType<typeof clientFlagsOf>["flags"];
  isEcommerce: boolean;
  lastMetaChange: LastMetaChange;
  latestCall: any;
  noRecentClientCall: boolean | null;
};

/** The campaign_pulse_snapshots row, plus the in-memory digest fields. */
export function snapshotRow(input: SnapshotRowInput) {
  const { client, scored, statuses, lastMetaChange, latestCall } = input;
  const { leadMetrics, ecommerceMetrics } = scored;
  // No campaign runs: the change is from before the pause, so none is shown.
  const inactive = statuses.status === "inactive";
  return {
    tenant_id: input.tenantId,
    agency_id: client.agency_id,
    client_id: client.id,
    calculated_at: input.now.toISOString(),
    data_fresh_through: scored.freshest,
    status: statuses.status,
    campaign_goal_mode: scored.goalMode,
    is_ecommerce: input.isEcommerce,
    lead_spend_7d: round(leadMetrics.spend),
    ecommerce_spend_7d: round(ecommerceMetrics.spend),
    spend_7d: round(leadMetrics.spend + ecommerceMetrics.spend),
    leads_7d: round(leadMetrics.outcomes),
    cpl_7d: round(leadMetrics.efficiency),
    cpl_change_pct: inactive ? null : round(leadMetrics.changePct, 1),
    purchases_7d: round(ecommerceMetrics.outcomes),
    revenue_7d: round(ecommerceMetrics.revenue),
    roas_7d: round(ecommerceMetrics.efficiency),
    roas_change_pct: inactive ? null : round(ecommerceMetrics.changePct, 1),
    lead_goal_status: statuses.leadStatus,
    ecommerce_goal_status: statuses.ecommerceStatus,
    campaign_breakdown: scored.campaignBreakdown,
    flags: input.flags,
    source: "synced_crm",
    last_meta_change_at: lastMetaChange.at,
    last_meta_change_type: lastMetaChange.type,
    last_meta_change_actor: lastMetaChange.actor,
    last_meta_change_object: lastMetaChange.object,
    meta_change_availability: lastMetaChange.availability,
    last_client_call_at: latestCall?.last_client_call_at || null,
    last_client_call_by: latestCall?.last_client_call_by || null,
    // In-memory only: derived from last_client_call_at, not a stored column.
    no_recent_client_call: input.noRecentClientCall,
    client_name: client.name,
    agency_name: (client.agencies as any)?.name || null,
  };
}
