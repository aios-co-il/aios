import type { DbClient } from "../../_shared/supabase-clients.ts";

// ─── Tool router (embedding-backed) ───
// Carmen has ~140 tools; sending all of them every request wastes tokens,
// dilutes tool selection, and collides with OpenAI's 128-tool cap. The router
// embeds the user's message and keeps only the most relevant tools plus an
// always-on core set, so each request carries a small, focused toolset. Fully
// best-effort: any failure falls back to the full set (capToolsForTarget stays
// as the final backstop for OpenAI's limit).
// Reflex tools Carmen must always be able to reach regardless of the message.

/** Meta requests one live campaign read may spend: campaigns, ad sets and day insights, paged. */

/**
 * Tenants whose rows a tool may read without its own agency filter: only the
 * caller's tenant. A share (agency_tenant_access) opens one agency of the
 * source tenant, never the whole tenant, so tools that serve shared agencies
 * read the share rows themselves (client-card-scope, status-scope). Widening
 * this list leaked a partner tenant's pulse, clients and memory to Carmen.
 */
export async function getAccessibleTenantIds(
  _supabase: DbClient,
  tenantId: string,
): Promise<Array<string>> {
  return [tenantId];
}

/** One agency a partner tenant shares with the caller's tenant (agency_tenant_access). */
export type SharedAgencyGrant = { sourceTenantId: string; agencyId: string };

/** Agencies other tenants share with `tenantId`; a failed read throws, never widens. */
export async function getSharedAgencyGrants(
  supabase: DbClient,
  tenantId: string,
): Promise<Array<SharedAgencyGrant>> {
  const { data, error } = await supabase
    .from("agency_tenant_access")
    .select("source_tenant_id, agency_id")
    .eq("accessing_tenant_id", tenantId);
  if (error) {
    throw new Error(`agency_tenant_access: ${error.message}`);
  }
  return (data || [])
    .filter((row) => row.source_tenant_id && row.agency_id)
    .filter((row) => row.source_tenant_id !== tenantId)
    .map((row) => ({
      sourceTenantId: row.source_tenant_id,
      agencyId: row.agency_id,
    }));
}

/**
 * A PostgREST `or` filter for tables keyed by tenant_id and agency_id: every
 * row of the caller's tenant, plus a partner tenant's rows of the agencies it
 * shares, never the partner's other agencies.
 */
export function tenantRowsFilter(
  tenantId: string,
  grants: Array<SharedAgencyGrant>,
): string {
  const agenciesBySource = new Map<string, Array<string>>();
  for (const grant of grants) {
    agenciesBySource.set(grant.sourceTenantId, [
      ...(agenciesBySource.get(grant.sourceTenantId) || []),
      grant.agencyId,
    ]);
  }
  const shared = [...agenciesBySource].map(
    ([source, agencies]) =>
      `and(tenant_id.eq.${source},agency_id.in.(${agencies.join(",")}))`,
  );
  return [`tenant_id.eq.${tenantId}`, ...shared].join(",");
}

/** The scope's tenant-rows filter; a context without one reads only its own tenants. */
export function tenantRowsFilterOf(scope: {
  tenantRowsFilter?: string;
  accessibleTenantIds: Array<string>;
}): string {
  return (
    scope.tenantRowsFilter ||
    `tenant_id.in.(${scope.accessibleTenantIds.join(",")})`
  );
}
