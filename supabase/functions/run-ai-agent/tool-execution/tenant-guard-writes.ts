import { TENANT_TABLES } from "./tenant-tables.generated.ts";
import type { TenantGuardScope } from "./tenant-guard.ts";

type Row = Record<string, unknown>;

/** Throws before a write sends a row of a tenant the caller may not touch. */
export function assertRowsAllowed(
  table: string,
  values: unknown,
  scope: TenantGuardScope,
): void {
  const rows = (Array.isArray(values) ? values : [values]).filter(
    (row): row is Row => typeof row === "object" && row !== null,
  );
  const refused = rows.find((row) => !rowAllowed(table, row, scope));
  if (refused) {
    console.error(
      `[tenant-guard] refused a ${table} write for tenant ${String(refused.tenant_id)} from tenant ${scope.tenantId}`,
    );
    throw new Error(
      `tenant guard: ${table} row belongs to another tenant (${String(refused.tenant_id)})`,
    );
  }
}

/** Whether a row written to `table` belongs to the caller or to what a partner shares with it. */
export function rowAllowed(
  table: string,
  row: Row,
  scope: TenantGuardScope,
): boolean {
  const tenantId = row.tenant_id;
  if (tenantId === undefined || tenantId === scope.tenantId) {
    return true;
  }
  const keys = TENANT_TABLES[table];
  const sharedAgency =
    keys?.agencyId &&
    scope.sharedAgencies.some(
      (share) =>
        share.sourceTenantId === tenantId && share.agencyId === row.agency_id,
    );
  const sharedClient =
    keys?.clientId &&
    scope.sharedClients.some(
      (share) =>
        share.sourceTenantId === tenantId && share.clientId === row.client_id,
    );
  return Boolean(sharedAgency || sharedClient);
}
