import { applyClientIdFilter } from "./client-filter.ts";
import type { Db } from "./clients.ts";

/** A crm_tables row as the list returns it. */
export type TableRow = {
  id: string;
  client_id?: unknown;
  integration_settings?: unknown;
} & Record<string, unknown>;

/** The list's query-string filters. */
export type TableFilters = {
  agencyId: string | null;
  slug: string | null;
  clientId: string | null;
};

/** What every list read needs. */
type TableRead = {
  supabase: Db;
  tenantId: string | null;
  filters: TableFilters;
};

/** How a read applies the agency filter. */
type AgencyFilter = "or-unassigned" | "exact" | "none";

/** The tenant's own tables; an agency filter keeps unassigned tables too. A failure throws. */
export async function readOwnTables(read: TableRead): Promise<Array<TableRow>> {
  const query = read.supabase
    .from("crm_tables")
    .select("*")
    .eq("tenant_id", read.tenantId);
  const { data, error } = await withFilters(
    ordered(query),
    read.filters,
    "or-unassigned",
  );
  if (error) {
    throw error;
  }
  return data || [];
}

/** Foreign tenants' tables of the agencies; a failure is logged and returns none. */
export async function readForeignByAgency(
  read: TableRead,
  agencyIds: Array<string>,
  kind: "shared" | "owned-agency",
): Promise<Array<TableRow>> {
  const query = read.supabase
    .from("crm_tables")
    .select("*")
    .neq("tenant_id", read.tenantId)
    .in("agency_id", agencyIds);
  const { data, error } = await withFilters(
    ordered(query),
    read.filters,
    "exact",
  );
  if (error) {
    console.error(
      kind === "shared"
        ? "Error fetching shared tables:"
        : "Error fetching owned-agency foreign tables:",
      error,
    );
    return [];
  }
  return data || [];
}

/**
 * Foreign tenants' tables linked to a client of the agencies, for rows whose
 * own agency_id is empty. A failure is logged and returns none.
 */
export async function readForeignByClient(
  read: TableRead,
  agencyIds: Array<string>,
): Promise<Array<TableRow>> {
  const { data: relevantClients, error: clientsErr } = await read.supabase
    .from("clients")
    .select("id")
    .in("agency_id", agencyIds);
  if (clientsErr) {
    console.error(
      "Error fetching clients for foreign-by-client lookup:",
      clientsErr,
    );
    return [];
  }
  const clientIds = (relevantClients || []).map((c) => c.id);
  return readForeignOfClients(read, clientIds, "none");
}

/**
 * Foreign tenants' tables of the clients the caller works on: their team's,
 * and for SEO staff the SEO clients of every organization they belong to. A
 * failure is logged and returns none.
 */
export async function readForeignByPermission(
  read: TableRead,
  userId: string,
): Promise<Array<TableRow>> {
  const { data: clientIds, error } = await read.supabase.rpc(
    "get_user_client_ids",
    { _user_id: userId },
  );
  if (error) {
    console.error("Error fetching the caller's clients:", error);
    return [];
  }
  return readForeignOfClients(read, clientIds || [], "exact");
}

/** Foreign tenants' tables of these clients; a failure is logged and returns none. */
async function readForeignOfClients(
  read: TableRead,
  clientIds: Array<string>,
  agencyFilter: AgencyFilter,
): Promise<Array<TableRow>> {
  if (clientIds.length === 0) {
    return [];
  }
  const query = read.supabase
    .from("crm_tables")
    .select("*")
    .neq("tenant_id", read.tenantId)
    .in("client_id", clientIds);
  const { data, error } = await withFilters(
    ordered(query),
    read.filters,
    agencyFilter,
  );
  if (error) {
    console.error("Error fetching foreign tables by client:", error);
    return [];
  }
  return data || [];
}

/** Category first, then newest. */
function ordered<Q extends TableQuery>(query: Q): Q {
  return query
    .order("category", { ascending: true, nullsFirst: false })
    .order("created_at", { ascending: false });
}

/** The query-builder calls the filters use. */
type TableQuery = ReturnType<ReturnType<Db["from"]>["select"]>;

/** Applies the agency, slug and client filters a read honours. */
function withFilters<Q extends TableQuery>(
  query: Q,
  filters: TableFilters,
  agencyFilter: AgencyFilter,
): Q {
  let filtered = query;
  if (filters.agencyId && filters.agencyId !== "all") {
    if (agencyFilter === "or-unassigned") {
      filtered = filtered.or(
        `agency_id.eq.${filters.agencyId},agency_id.is.null`,
      );
    } else if (agencyFilter === "exact") {
      filtered = filtered.eq("agency_id", filters.agencyId);
    }
  }
  if (filters.slug) {
    filtered = filtered.eq("slug", filters.slug);
  }
  if (filters.clientId) {
    filtered = applyClientIdFilter(filtered, filters.clientId);
  }
  return filtered;
}
