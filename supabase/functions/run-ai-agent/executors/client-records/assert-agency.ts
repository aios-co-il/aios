import type { ClientToolContext } from "../client-contracts.ts";

/**
 * Throws unless the agency is the organization's own or one shared with it,
 * the rule create_client_with_assignment applies on the screen.
 */
export async function assertAgencyOfTenant(
  agencyId: string,
  { supabase, tenantId }: Pick<ClientToolContext, "supabase" | "tenantId">,
): Promise<void> {
  const own = await supabase
    .from("agencies")
    .select("id")
    .eq("id", agencyId)
    .eq("tenant_id", tenantId)
    .limit(1);
  if (own.error) {
    throw own.error;
  }
  if (own.data.length) {
    return;
  }

  const shared = await supabase
    .from("agency_tenant_access")
    .select("agency_id")
    .eq("agency_id", agencyId)
    .eq("accessing_tenant_id", tenantId)
    .limit(1);
  if (shared.error) {
    throw shared.error;
  }
  if (!shared.data.length) {
    console.warn(
      `[create_client] refused agency ${agencyId} for tenant ${tenantId}`,
    );
    throw new Error("Agency does not belong to this organization");
  }
}
