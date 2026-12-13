/* eslint-disable @typescript-eslint/no-explicit-any */
import { detectCampaignGoalMode } from "../../_shared/campaign-pulse.ts";
import type { ClientPulseContext } from "./client-context.ts";

/** The row a client gets when scoring it failed: no_data, with a retry flag. */
export function noDataSnapshot(ctx: ClientPulseContext, client: any) {
  const { tenantId, now, activeTablesByClient } = ctx;
  return {
    tenant_id: tenantId,
    agency_id: client.agency_id,
    client_id: client.id,
    calculated_at: now.toISOString(),
    data_fresh_through: null,
    status: "no_data",
    campaign_goal_mode: detectCampaignGoalMode(
      activeTablesByClient.get(client.id) || [],
    ),
    is_ecommerce: !!client.is_ecommerce,
    spend_7d: 0,
    leads_7d: 0,
    lead_spend_7d: 0,
    ecommerce_spend_7d: 0,
    cpl_7d: null,
    cpl_change_pct: null,
    purchases_7d: 0,
    revenue_7d: 0,
    roas_7d: null,
    roas_change_pct: null,
    lead_goal_status: "no_data",
    ecommerce_goal_status: null,
    campaign_breakdown: [],
    flags: ["שגיאה בחישוב דופק — נסה שוב"],
    source: "synced_crm",
    last_meta_change_at: null,
    last_meta_change_type: null,
    last_meta_change_actor: null,
    last_meta_change_object: null,
    meta_change_availability: "meta_api_unavailable",
    last_client_call_at: null,
    last_client_call_by: null,
    no_recent_client_call: null,
    client_name: client.name,
    agency_name: (client.agencies as any)?.name || null,
  };
}
