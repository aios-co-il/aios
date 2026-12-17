import { z } from "npm:zod@3.25.76";
import type { DbClient } from "../../_shared/supabase-clients.ts";
import type { CheckRow } from "../check-row.ts";
import {
  CAMPAIGN_TABLE_TYPES,
  campaignServices,
  isAccountConnected,
  platformTables,
} from "./campaign-tables.ts";
import {
  buildHealthWhatsAppDigest,
  buildPulseDashboardAbsoluteUrl,
  isSyncStale,
  pickFreshestTablePerPlatform,
} from "../../_shared/campaign-pulse.ts";

/** Build the existing tenant digest from its accessible agencies and active campaign tables. */
export async function buildTenantHealthDigest(
  supabase: DbClient,
  tenantId: string,
  checks: Array<CheckRow>,
): Promise<string> {
  const [
    { data: ownedAgencies },
    { data: sharedAgencies },
    { data: tenantRow },
  ] = await Promise.all([
    supabase.from("agencies").select("id").eq("tenant_id", tenantId),
    supabase
      .from("agency_tenant_access")
      .select("agency_id")
      .eq("accessing_tenant_id", tenantId),
    supabase.from("tenants").select("slug").eq("id", tenantId).maybeSingle(),
  ]);
  const agencyIds = Array.from(
    new Set([
      ...(ownedAgencies || []).map((agency) => agency.id),
      ...(sharedAgencies || []).map((agency) => agency.agency_id),
    ]),
  );
  const { data: allClients } = await supabase
    .from("clients")
    .select("id, name, services, agency_id, agencies(name)")
    .in(
      "agency_id",
      agencyIds.length ? agencyIds : ["00000000-0000-0000-0000-000000000000"],
    )
    .eq("status", "active")
    .order("name");
  const clients = (allClients || []).filter(
    (client) => campaignServices(client).size > 0,
  );
  const clientIds = clients.map((client) => client.id);
  const { data: allTables } = clientIds.length
    ? await supabase
        .from("crm_tables")
        .select(
          "id, name, client_id, integration_type, integration_settings, campaign_active, last_sync_at",
        )
        .in("client_id", clientIds)
        .in("integration_type", CAMPAIGN_TABLE_TYPES)
    : { data: [] };

  let issueCount = 0;
  let activeConnections = 0;
  for (const client of clients) {
    const services = campaignServices(client);
    const clientTables = (allTables || []).filter(
      (table) => table.client_id === client.id,
    );
    for (const platform of ["meta", "google"] as const) {
      const expected =
        platform === "meta"
          ? services.has("ppc_meta")
          : services.has("ppc_google");
      if (!expected) {
        continue;
      }
      const configured = platformTables(clientTables, platform);
      // Existing tables that were explicitly switched off represent a paused
      // campaign and are excluded from both the health and performance reports.
      const active = configured.filter(
        (table) => table.campaign_active !== false,
      );
      if (configured.length > 0 && active.length === 0) {
        continue;
      }
      // Missing report tables are shown on the Pulse Dashboard only — never WA.
      if (active.length === 0) {
        continue;
      }
      // One connection per platform — evaluate the freshest table only so an
      // abandoned duplicate (old ecommerce row) cannot false-positive.
      const [best] = pickFreshestTablePerPlatform(
        active.map((table) => ({
          ...table,
          integration_settings: z
            .record(z.unknown())
            .catch({})
            .parse(table.integration_settings),
        })),
      );
      if (!best) {
        continue;
      }
      activeConnections += 1;
      if (!isAccountConnected(best)) {
        issueCount += 1;
        continue;
      }
      if (isSyncStale(best)) {
        issueCount += 1;
      }
    }
  }

  const relevantChecks = checks.filter(
    (check) => check.tenant_id === null || check.tenant_id === tenantId,
  );
  issueCount += relevantChecks.filter((item) => item.status !== "ok").length;
  const okChecks = relevantChecks.filter((item) => item.status === "ok").length;
  const tenantSlug = tenantRow?.slug || tenantId;
  return buildHealthWhatsAppDigest({
    activeConnections,
    systemChecks: relevantChecks.length,
    okChecks,
    issueCount,
    dashboardUrl: buildPulseDashboardAbsoluteUrl(tenantSlug),
  });
}
