import type { TableCall } from "./call.ts";
import { tableMatchesClientFilter } from "./client-filter.ts";
import { jsonResponse } from "./http.ts";
import {
  type TableFilters,
  type TableRow,
  readForeignByClient,
  readForeignByAgency,
  readForeignByPermission,
  readOwnTables,
} from "./table-reads.ts";
import { resolveViewTenant } from "./view-tenant.ts";

/**
 * GET: the tables the caller's tenant sees, deduped: its own, foreign
 * tenants' tables of agencies shared with it or owned by it, foreign tables of
 * clients in those agencies, and foreign tables of the clients the caller works
 * on. `agency_id`, `slug` and `client_id` narrow the list; a client filter also
 * keeps legacy settings-only links.
 */
export async function listTables(call: TableCall): Promise<Response> {
  const { req, supabase } = call;
  const url = new URL(req.url);
  const filters: TableFilters = {
    agencyId: url.searchParams.get("agency_id"),
    slug: url.searchParams.get("slug"),
    clientId: url.searchParams.get("client_id"),
  };
  const requestedTenantId = url.searchParams.get("tenant_id");
  const tenantId = await resolveViewTenant(call, requestedTenantId);

  if (!tenantId) {
    console.error("[crm-tables] no resolved tenant for user", call.userId);
    return requestedTenantId
      ? jsonResponse({ error: "No tenant found" }, 404)
      : jsonResponse({ error: "Missing tenant_id parameter" }, 400);
  }

  const { data: sharedAgencies } = await supabase
    .from("agency_tenant_access")
    .select("agency_id")
    .eq("accessing_tenant_id", tenantId);
  const sharedAgencyIds = sharedAgencies?.map((sa) => sa.agency_id) || [];

  // Agencies our tenant owns catch tables a cross-tenant user created in
  // their own tenant but assigned to one of our agencies.
  const { data: ownedAgencies } = await supabase
    .from("agencies")
    .select("id")
    .eq("tenant_id", tenantId);
  const ownedAgencyIds = ownedAgencies?.map((a) => a.id) || [];

  const read = { supabase, tenantId, filters };
  let allTables: Array<TableRow> = await readOwnTables(read);
  if (sharedAgencyIds.length > 0) {
    allTables = [
      ...allTables,
      ...(await readForeignByAgency(read, sharedAgencyIds, "shared")),
    ];
  }
  if (ownedAgencyIds.length > 0) {
    allTables = [
      ...allTables,
      ...(await readForeignByAgency(read, ownedAgencyIds, "owned-agency")),
    ];
  }
  const accessibleAgencyIds = Array.from(
    new Set([...ownedAgencyIds, ...sharedAgencyIds]),
  );
  if (accessibleAgencyIds.length > 0) {
    allTables = [
      ...allTables,
      ...(await readForeignByClient(read, accessibleAgencyIds)),
    ];
  }
  allTables = [
    ...allTables,
    ...(await readForeignByPermission(read, call.userId)),
  ];

  return jsonResponse(dedupeTables(allTables, filters.clientId));
}

/** Each table once; with a client filter, only that client's tables. */
function dedupeTables(
  allTables: Array<TableRow>,
  clientIdFilter: string | null,
): Array<TableRow> {
  const seen = new Set<string>();
  return allTables.filter((t) => {
    if (clientIdFilter && !tableMatchesClientFilter(t, clientIdFilter)) {
      return false;
    }
    if (seen.has(t.id)) {
      return false;
    }
    seen.add(t.id);
    return true;
  });
}
