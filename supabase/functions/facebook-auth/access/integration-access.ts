import { refuseOutsider } from "./caller.ts";
import { type FbDb, type FbIntegration } from "../context.ts";

/**
 * Null when the user may act on the connection, else the 403 to send. The
 * rule follows what the app lets the user read of tenant_integrations: a
 * member of its tenant or a super admin, the user who made it, or a member of
 * a tenant it is shared with (integration_tenant_access).
 */
export async function refuseIntegrationOutsider(
  supabase: FbDb,
  integration: FbIntegration,
  userId: string,
): Promise<Response | null> {
  const refusal = await refuseOutsider(supabase, integration.tenant_id, userId);
  if (!refusal || integration.user_id === userId) {
    return null;
  }
  return (await sharedWithUserTenant(supabase, integration.id, userId))
    ? null
    : refusal;
}

/** Whether the connection is shared with a tenant the user is a member of. */
async function sharedWithUserTenant(
  supabase: FbDb,
  integrationId: string,
  userId: string,
): Promise<boolean> {
  const { data: shares } = await supabase
    .from("integration_tenant_access")
    .select("accessing_tenant_id")
    .eq("integration_id", integrationId);
  const tenantIds = (shares ?? []).map(
    (share: { accessing_tenant_id: string }) => share.accessing_tenant_id,
  );
  if (tenantIds.length === 0) {
    return false;
  }
  // tenant-scope: the caller's own memberships among the tenants the connection is shared with
  const { data: memberships } = await supabase
    .from("tenant_users")
    .select("tenant_id")
    .eq("user_id", userId)
    .in("tenant_id", tenantIds)
    .limit(1);
  return (memberships ?? []).length > 0;
}
