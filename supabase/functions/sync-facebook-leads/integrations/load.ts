import type { DbClient } from "../../_shared/supabase-clients.ts";

/** The active Facebook Lead Ads integrations to sync: the given one, else the tenant's own. */
export async function loadIntegrations(
  db: DbClient,
  tenantId: string,
  integrationId: string | undefined,
) {
  let query = db
    .from("tenant_integrations")
    .select("*")
    .eq("integration_type", "facebook_lead_ads")
    .eq("is_active", true);

  if (integrationId) {
    query = query.eq("id", integrationId);
  } else {
    query = query.eq("tenant_id", tenantId);
  }

  return await query;
}
