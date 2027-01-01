import type { TenantGuardScope } from "./tenant-guard.ts";
import { TENANT_TABLES } from "./tenant-tables.generated.ts";

/** Tables whose rows without a tenant are global defaults every tenant reads (never writes). */
const GLOBAL_ROW_TABLES = new Set(["ai_skills", "agent_tools"]);

/**
 * The PostgREST `or` filter for a table's rows the caller may touch, or null
 * when its own tenant is all: partner rows of shared agencies or clients, and
 * on a read (`global`) the tenantless rows of GLOBAL_ROW_TABLES.
 */
export function partnerFilter(
  table: string,
  scope: TenantGuardScope,
  global = false,
): string | null {
  const keys = TENANT_TABLES[table];
  const parts = [`tenant_id.eq.${scope.tenantId}`];
  if (keys?.agencyId) {
    for (const [source, ids] of groupBySource(
      scope.sharedAgencies,
      "agencyId",
    )) {
      parts.push(`and(tenant_id.eq.${source},agency_id.in.(${ids.join(",")}))`);
    }
  }
  if (keys?.clientId) {
    for (const [source, ids] of groupBySource(
      scope.sharedClients,
      "clientId",
    )) {
      parts.push(`and(tenant_id.eq.${source},client_id.in.(${ids.join(",")}))`);
    }
  }
  if (global && GLOBAL_ROW_TABLES.has(table)) {
    parts.push("tenant_id.is.null");
  }
  return parts.length > 1 ? parts.join(",") : null;
}

/** Ids per source tenant. */
function groupBySource<Key extends "agencyId" | "clientId">(
  shares: Array<{ sourceTenantId: string } & Record<Key, string>>,
  key: Key,
): Map<string, Array<string>> {
  const bySource = new Map<string, Array<string>>();
  for (const share of shares) {
    bySource.set(share.sourceTenantId, [
      ...(bySource.get(share.sourceTenantId) ?? []),
      share[key],
    ]);
  }
  return bySource;
}
