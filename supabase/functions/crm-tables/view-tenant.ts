import type { TableCall } from "./call.ts";

/**
 * The tenant the client UI is showing, when the caller is a member of it;
 * else the caller's default tenant. The global user_active_tenant row is
 * shared across devices, so another session's tenant must not scope this one.
 */
export async function resolveViewTenant(
  { supabase, userId }: TableCall,
  requestedTenantId: string | null,
): Promise<string | null> {
  if (requestedTenantId) {
    const { data: membership } = await supabase
      .from("tenant_users")
      .select("tenant_id")
      .eq("user_id", userId)
      .eq("tenant_id", requestedTenantId)
      .maybeSingle();
    if (membership) {
      return requestedTenantId;
    }
  }
  const { data: fallbackTenantId } = await supabase.rpc("get_user_tenant_id", {
    _user_id: userId,
  });
  return fallbackTenantId;
}
