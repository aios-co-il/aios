import type { DbClient } from "../supabase-clients.ts";
import {
  normalizeGoogleCustomerId,
  extractAccountIdFromReportTable,
} from "../client-report-sync.mjs";

/** Maps accessible clients by their card or assigned Google Ads report account. */
export async function buildGoogleCustomerClientMap(
  supabase: DbClient,
  tenantIds: Array<string>,
) {
  const map = new Map<string, { id: string; name: string }>();

  // tenant-scope: account mapping retains the caller-resolved tenant set (AIO-95).
  const { data: linkedClients, error: linkedClientsError } = await supabase
    .from("clients")
    .select("id, name, google_ads_account_id")
    .in("tenant_id", tenantIds)
    .not("google_ads_account_id", "is", null);

  if (linkedClientsError) {
    throw linkedClientsError;
  }

  for (const c of linkedClients || []) {
    const cid = normalizeGoogleCustomerId(c.google_ads_account_id);
    if (cid) {
      map.set(cid, { id: c.id, name: c.name });
    }
  }

  // tenant-scope: report rows enter the map only through the tenant-filtered clientById lookup below (AIO-95).
  const { data: gTables, error: tablesError } = await supabase
    .from("crm_tables")
    .select("client_id, integration_settings")
    .eq("integration_type", "google_ads")
    .not("client_id", "is", null);

  if (tablesError) {
    throw tablesError;
  }

  const tableClientIds = [
    ...new Set(
      (gTables || [])
        .map((t) => t.client_id)
        .filter((id): id is string => Boolean(id)),
    ),
  ];
  if (tableClientIds.length === 0) {
    return map;
  }

  // tenant-scope: report client IDs must also belong to the caller-resolved tenant set (AIO-95).
  const { data: tableClients, error: clientsError } = await supabase
    .from("clients")
    .select("id, name, tenant_id")
    .in("id", tableClientIds)
    .in("tenant_id", tenantIds);

  if (clientsError) {
    throw clientsError;
  }

  const clientById = new Map((tableClients || []).map((c) => [c.id, c]));

  for (const t of gTables || []) {
    const customerId = extractAccountIdFromReportTable(
      "google_ads",
      typeof t.integration_settings === "object" &&
        t.integration_settings !== null &&
        !Array.isArray(t.integration_settings)
        ? t.integration_settings
        : null,
    );
    if (!customerId || map.has(customerId)) {
      continue;
    }
    const client = t.client_id ? clientById.get(t.client_id) : undefined;
    if (client?.id) {
      map.set(customerId, { id: client.id, name: client.name });
    }
  }

  return map;
}
