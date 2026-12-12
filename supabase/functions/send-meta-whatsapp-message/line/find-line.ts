// send-meta-whatsapp-message: the Meta line a send goes out on.
import type { DbClient } from "../../_shared/supabase-clients.ts";
import type { Database } from "../../_shared/database.types.ts";

export type MetaLine =
  Database["public"]["Tables"]["tenant_integrations"]["Row"];

/**
 * The active Meta line named by `integrationId`, else the tenant's oldest.
 * A shared line keeps its canonical row and token in the owner tenant, so a
 * named line is read across tenants and checked by `lineAccessDenied`.
 */
export async function findMetaLine(
  admin: DbClient,
  tenantId: string,
  integrationId: string | undefined,
): Promise<MetaLine | null> {
  // tenant-scope: a named line may be shared from another tenant; lineAccessDenied checks it
  let query = admin
    .from("tenant_integrations")
    .select("*")
    .eq("integration_type", "meta_whatsapp")
    .eq("is_active", true);
  query = integrationId
    ? query.eq("id", integrationId)
    : query.eq("tenant_id", tenantId);
  const { data, error } = await query.order("created_at").limit(1);
  if (error) {
    throw error;
  }
  return data?.[0] ?? null;
}
