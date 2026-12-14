/* eslint-disable @typescript-eslint/no-explicit-any */
import {
  CAMPAIGN_TABLE_TYPES,
  tableMatchesServices,
} from "../../_shared/campaign-pulse.ts";
import { clientCampaignServices } from "../context.ts";
import { splitReportTables } from "../report-tables.ts";

/** The campaign clients' report tables, all of them and split into active and switched off. */
export type ClientReportTables = {
  allTables: Array<any>;
  activeByClient: Map<string, Array<any>>;
  offByClient: Map<string, Array<any>>;
};

/**
 * The campaign clients' report tables, or the read error. Switched-off
 * tables never feed the numbers or the campaign alerts; only their recent
 * spend is read, for report_off_spending (AIO-501).
 */
export async function loadClientReportTables(
  supabase: any,
  campaignClients: Array<any>,
): Promise<{ reportTables: ClientReportTables } | { error: string }> {
  const clientIds = campaignClients.map((client: any) => client.id);
  const tableResult = clientIds.length
    ? await supabase
        .from("crm_tables")
        .select(
          "id, client_id, name, integration_type, category, integration_settings, campaign_active, campaign_active_changed_at, campaign_active_changed_by, campaign_active_changed_via, last_sync_at",
        )
        .in("client_id", clientIds)
        .in("integration_type", [...CAMPAIGN_TABLE_TYPES])
    : { data: [], error: null };
  if (tableResult.error) {
    return { error: tableResult.error.message };
  }
  const allTables: Array<any> = tableResult.data || [];
  const split = splitReportTables(allTables, (table: any) => {
    const client = campaignClients.find(
      (item: any) => item.id === table.client_id,
    );
    return (
      !!client && tableMatchesServices(table, clientCampaignServices(client))
    );
  });
  return { reportTables: { allTables, ...split } };
}
