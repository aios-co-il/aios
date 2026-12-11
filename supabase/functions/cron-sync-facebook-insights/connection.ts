import type { InsightsDb, InsightsSettings, InsightsTable } from "./context.ts";

type Connection = {
  api_key: string | null;
  shared_from_integration_id: string | null;
  connection_visibility: string | null;
};

const CONNECTION_COLUMNS =
  "api_key, shared_from_integration_id, connection_visibility";
const FACEBOOK_TYPES = ["facebook", "facebook_lead_ads"];

/**
 * The tenant's Facebook token, respecting connection_visibility: the
 * integration stored in the settings, else an org/private one, else any
 * active one (legacy); a shared connection lends its source's token.
 */
export async function insightsAccessToken(
  supabase: InsightsDb,
  table: InsightsTable,
  settings: InsightsSettings,
): Promise<string | null> {
  const storedIntegrationId = settings.integration_id || null;
  let { data: integration } = storedIntegrationId
    ? await supabase
        .from("tenant_integrations")
        .select(CONNECTION_COLUMNS)
        .eq("id", storedIntegrationId)
        .eq("is_active", true)
        .maybeSingle()
    : await supabase
        .from("tenant_integrations")
        .select(CONNECTION_COLUMNS)
        .eq("tenant_id", table.tenant_id)
        .in("integration_type", FACEBOOK_TYPES)
        .eq("is_active", true)
        .in("connection_visibility", ["org", "private"])
        .order("updated_at", { ascending: false })
        .limit(1)
        .maybeSingle();
  if (!integration) {
    const { data: fallback } = await supabase
      .from("tenant_integrations")
      .select(CONNECTION_COLUMNS)
      .eq("tenant_id", table.tenant_id)
      .in("integration_type", FACEBOOK_TYPES)
      .eq("is_active", true)
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    integration = fallback;
  }
  const connection = integration as Connection | null;
  if (connection?.shared_from_integration_id && !connection.api_key) {
    const { data: sourceIntegration } = await supabase
      .from("tenant_integrations")
      .select("api_key")
      .eq("id", connection.shared_from_integration_id)
      .eq("is_active", true)
      .maybeSingle();
    if (sourceIntegration?.api_key) {
      return sourceIntegration.api_key;
    }
  }
  return connection?.api_key || null;
}
