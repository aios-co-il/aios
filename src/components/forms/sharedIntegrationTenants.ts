/** Other member tenants whose joined row is visible to the caller. */
export function sharedIntegrationTenants(
  rows: Array<{
    tenant_id: string;
    tenants: { id: string; name: string; slug: string } | null;
  }>,
  currentTenantId: string,
) {
  return rows.flatMap((row) =>
    row.tenant_id !== currentTenantId && row.tenants ? [row.tenants] : [],
  );
}
