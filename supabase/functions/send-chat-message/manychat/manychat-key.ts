// The tenant's ManyChat API key, from its active ManyChat integration.
import type { DbClient } from "../../_shared/supabase-clients.ts";

/** The key, or null when the tenant has no usable integration. */
export async function manychatKey(
  db: DbClient,
  tenantId: string,
): Promise<string | null> {
  const { data, error } = await db
    .from("tenant_integrations")
    .select("api_key")
    .eq("tenant_id", tenantId)
    .eq("integration_type", "manychat")
    .eq("is_active", true)
    .single();
  if (error || !data || !data.api_key) {
    console.error("Integration error:", error);
    return null;
  }
  return data.api_key;
}
