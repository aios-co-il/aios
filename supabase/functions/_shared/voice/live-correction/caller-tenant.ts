import { isTenantMember } from "../../auth/tenant-access.ts";
import type { DbClient } from "../../supabase-clients.ts";

/**
 * The organization a user writes in: the one the client names, else their active one, and only
 * while they are a member of it. None means that no organization's names may be read for them.
 */
export async function callerTenant(
  supabase: DbClient,
  userId: string,
  requested?: string | null,
): Promise<string | undefined> {
  try {
    const tenantId = requested || (await activeTenant(supabase, userId));
    return tenantId && (await isTenantMember(supabase, tenantId, userId))
      ? tenantId
      : undefined;
  } catch (e) {
    // The words still get through without the names.
    console.error("[live-correction] the user's organization not found", e);
    return undefined;
  }
}

async function activeTenant(
  supabase: DbClient,
  userId: string,
): Promise<string | null> {
  const { data, error } = await supabase.rpc("get_user_tenant_id", {
    _user_id: userId,
  });
  if (error) {
    throw new Error(`get_user_tenant_id failed: ${error.message}`);
  }
  return data;
}
