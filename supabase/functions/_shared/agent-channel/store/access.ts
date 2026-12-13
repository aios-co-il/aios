import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { loadCarmenAgent } from "../../carmen/load-carmen-agent.ts";

export async function userHasTenantAccess(
  sb: SupabaseClient,
  userId: string,
  tenantId: string,
): Promise<boolean> {
  try {
    const { data: superRow } = await sb
      .from("user_roles")
      .select("role")
      .eq("user_id", userId)
      .eq("role", "super_admin")
      .maybeSingle();
    if (superRow) {
      return true;
    }
  } catch {
    /* user_roles may not be readable */
  }
  const { data: membership } = await sb
    .from("tenant_users")
    .select("user_id")
    .eq("user_id", userId)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  return !!membership;
}

export async function resolveCarmenAgent(
  sb: Pick<SupabaseClient, "from">,
  tenantId: string,
): Promise<{ id: string; name: string } | null> {
  try {
    const agent = await loadCarmenAgent(sb, tenantId, { activeOnly: true });
    return agent ? { id: agent.id, name: agent.name } : null;
  } catch (err) {
    console.error("[agent-channel] Carmen agent lookup failed", tenantId, err);
    return null;
  }
}
