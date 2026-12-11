/* eslint-disable @typescript-eslint/no-explicit-any */

/** The org's agencies (own and shared with it) and the tenants their alerts are under. */
export type TenantAgencies = {
  agencyIds: Array<string>;
  alertTenantIds: Array<string>;
};

/** The org's own and shared agencies, or the read error. */
export async function loadTenantAgencies(
  supabase: any,
  tenantId: string,
): Promise<TenantAgencies | { error: string | undefined }> {
  const [
    { data: ownedAgencies, error: ownedAgenciesError },
    { data: sharedAgencies, error: sharedAgenciesError },
  ] = await Promise.all([
    supabase.from("agencies").select("id").eq("tenant_id", tenantId),
    supabase
      .from("agency_tenant_access")
      .select("agency_id, source_tenant_id")
      .eq("accessing_tenant_id", tenantId),
  ]);
  if (ownedAgenciesError || sharedAgenciesError) {
    return {
      error: ownedAgenciesError?.message || sharedAgenciesError?.message,
    };
  }
  const agencyIds = Array.from(
    new Set([
      ...(ownedAgencies || []).map((agency: any) => agency.id),
      ...(sharedAgencies || []).map((agency: any) => agency.agency_id),
    ]),
  ) as Array<string>;
  // Alerts for a shared agency are recorded under the agency's source tenant.
  const alertTenantIds = Array.from(
    new Set([
      tenantId,
      ...(sharedAgencies || [])
        .map((agency: any) => agency.source_tenant_id)
        .filter(Boolean),
    ]),
  ) as Array<string>;
  return { agencyIds, alertTenantIds };
}

/** The agency ids to filter by; a placeholder id when there are none, so the read is empty. */
export function agencyFilter(agencyIds: Array<string>): Array<string> {
  return agencyIds.length
    ? agencyIds
    : ["00000000-0000-0000-0000-000000000000"];
}
