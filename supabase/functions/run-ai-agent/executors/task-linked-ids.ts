import type { DbClient } from "../../_shared/supabase-clients.ts";

export type LinkedTaskTable = "leads" | "campaigners" | "ai_agents";

export interface TaskLinkedIds {
  clientId?: string | null;
  leadId?: string | null;
  campaignerId?: string | null;
}

/** Validates linked client/lead/campaigner ids against accessible tenants and returns the client's agency_id. */
export async function validateTaskLinkedIds(
  supabase: DbClient,
  ids: TaskLinkedIds,
  accessibleTenantIds: ReadonlyArray<string>,
): Promise<string | null> {
  if (ids.campaignerId) {
    await assertLinkedRecordInTenants(
      supabase,
      "campaigners",
      ids.campaignerId,
      accessibleTenantIds,
      "Campaigner",
    );
  }

  let clientAgencyId: string | null = null;
  if (ids.clientId) {
    clientAgencyId = await resolveTenantClientAgency(
      supabase,
      ids.clientId,
      accessibleTenantIds,
    );
  }

  if (ids.leadId) {
    await assertLinkedRecordInTenants(
      supabase,
      "leads",
      ids.leadId,
      accessibleTenantIds,
      "Lead",
    );
  }

  return clientAgencyId;
}

/** Loads a client's agency_id within the caller's accessible tenants or throws. */
export async function resolveTenantClientAgency(
  supabase: DbClient,
  clientId: string,
  accessibleTenantIds: ReadonlyArray<string>,
): Promise<string | null> {
  // tenant-scope: the caller's accessible tenants; an id outside them is rejected.
  const { data, error } = await supabase
    .from("clients")
    .select("agency_id")
    .eq("id", clientId)
    .in("tenant_id", accessibleTenantIds)
    .maybeSingle();

  if (error) {
    throw error;
  }

  if (!data) {
    throw new Error("Client not found in accessible tenants");
  }

  return data.agency_id ?? null;
}

/** Verifies a linked record exists in the given tenants before writing its id. */
export async function assertLinkedRecordInTenants(
  supabase: DbClient,
  table: LinkedTaskTable,
  id: string,
  tenantIds: ReadonlyArray<string>,
  label: string,
): Promise<void> {
  // tenant-scope: the caller's accessible tenants; an id outside them is rejected.
  const { data, error } = await supabase
    .from(table)
    .select("id")
    .eq("id", id)
    .in("tenant_id", tenantIds)
    .maybeSingle();

  if (error) {
    throw error;
  }

  if (!data) {
    throw new Error(`${label} not found in accessible tenants`);
  }
}
