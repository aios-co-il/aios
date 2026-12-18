import type { DbClient } from "../_shared/supabase-clients.ts";

/** The tenant's search provider: DataForSEO login, else a SerpAPI key. */
export type SearchCredentials = {
  base64Token: string | null;
  usingSerpApi: boolean;
  serpApiKey: string | null;
};

/**
 * Reads the tenant's active DataForSEO integration (email + password) and,
 * when it has none, falls back to its active SerpAPI key.
 */
export async function loadSearchCredentials(
  supabase: DbClient,
  tenantId: string,
): Promise<SearchCredentials> {
  let base64Token: string | null = null;
  let usingSerpApi = false;
  let serpApiKey: string | null = null;

  const { data: dataforSeoIntegration } = await supabase
    .from("tenant_integrations")
    .select("settings")
    .eq("tenant_id", tenantId)
    .eq("integration_type", "dataforseo")
    .eq("is_active", true)
    .single();

  const settings = dataforSeoIntegration?.settings as Record<
    string,
    any
  > | null;

  if (settings?.email && settings?.password) {
    base64Token = btoa(`${settings.email}:${settings.password}`);
  } else {
    // Fallback to SerpAPI
    const { data: serpIntegration } = await supabase
      .from("tenant_integrations")
      .select("api_key")
      .eq("tenant_id", tenantId)
      .eq("integration_type", "serpapi")
      .eq("is_active", true)
      .single();

    if (serpIntegration?.api_key) {
      usingSerpApi = true;
      serpApiKey = serpIntegration.api_key;
    }
  }
  return { base64Token, usingSerpApi, serpApiKey };
}
