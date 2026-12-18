/* eslint-disable @typescript-eslint/no-explicit-any */
import {
  clientAdAccountIds,
  selectPulseCriticalAlerts,
} from "../../_shared/campaign-pulse.ts";

/**
 * The open critical alerts (stopped campaigns, disapproved ads) of clients
 * that still have an active campaign table.
 */
export async function loadCriticalIssues(
  supabase: any,
  alertTenantIds: Array<string>,
  campaignClients: Array<any>,
  activeTablesByClient: Map<string, Array<any>>,
) {
  // tenant-scope: the org itself plus the source tenants of agencies shared with it (loadTenantAgencies)
  const alertResult = await supabase
    .from("campaign_alerts")
    .select(
      "client_id, ad_account_id, campaign_id, campaign_name, alert_type, severity",
    )
    .in("tenant_id", alertTenantIds)
    .is("resolved_at", null)
    .order("created_at", { ascending: false })
    .limit(500);
  if (alertResult.error) {
    console.warn(
      "[campaign-pulse] campaign alerts unavailable",
      alertResult.error.message,
    );
  }
  return selectPulseCriticalAlerts(
    alertResult.data || [],
    campaignClients.map((client: any) => {
      const activeTables = activeTablesByClient.get(client.id) || [];
      return {
        clientId: client.id,
        clientName: client.name,
        adAccountIds: clientAdAccountIds(activeTables),
        hasActiveCampaignTable: activeTables.length > 0,
      };
    }),
  );
}
