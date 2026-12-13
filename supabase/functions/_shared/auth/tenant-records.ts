/**
 * Whether the client and lead ids a signed-in caller names belong to the
 * tenant it acts for, so a service-role write can't attach another tenant's
 * records. Lookup errors throw.
 */
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";

/** The ids to check; an empty or missing id is not checked. */
export interface TenantRecordIds {
  client_id?: unknown;
  lead_id?: unknown;
}

/** True when every named client and lead is a row of the tenant. */
export async function recordsInTenant(
  admin: SupabaseClient,
  tenantId: string,
  ids: TenantRecordIds,
): Promise<boolean> {
  for (const [table, id] of [
    ["clients", ids.client_id],
    ["leads", ids.lead_id],
  ] as const) {
    if (!id) {
      continue;
    }
    const { data, error } = await admin
      .from(table)
      .select("id")
      .eq("id", String(id))
      .eq("tenant_id", tenantId)
      .maybeSingle();
    if (error) {
      throw error;
    }
    if (!data) {
      return false;
    }
  }
  return true;
}
