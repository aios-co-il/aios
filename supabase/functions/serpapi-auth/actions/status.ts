import type { Db } from "../db.ts";
import { json } from "../responses.ts";

/** The tenant's search integration: DataForSEO, else the old SerpApi row. */
async function searchIntegration(db: Db, tenantId: string) {
  const { data: dataforSeoIntegration } = await db
    .from("tenant_integrations")
    .select("id, is_active, settings, created_at, updated_at")
    .eq("tenant_id", tenantId)
    .eq("integration_type", "dataforseo")
    .single();
  if (dataforSeoIntegration) {
    return dataforSeoIntegration;
  }
  const { data: serpIntegration } = await db
    .from("tenant_integrations")
    .select("id, is_active, api_key, settings, created_at, updated_at")
    .eq("tenant_id", tenantId)
    .eq("integration_type", "serpapi")
    .single();
  return serpIntegration;
}

/** action=status: whether the tenant is connected and has credentials stored. */
export async function statusAction(
  db: Db,
  tenantId: string,
): Promise<Response> {
  const integration = await searchIntegration(db, tenantId);
  const settings: { email?: unknown; password?: unknown } | null =
    integration?.settings;
  return json({
    connected: !!integration?.is_active,
    has_credentials:
      !!(settings?.email && settings?.password) ||
      !!(integration && "api_key" in integration && integration.api_key),
    created_at: integration?.created_at,
    updated_at: integration?.updated_at,
  });
}
