/** The tenant's ManyChat API key, from its active manychat integration. */
import type { SyncClient } from "./caller.ts";
import { respond } from "./respond.ts";

/** The API key, or the answer when the integration is missing or off. */
export async function manychatApiKey(
  supabase: SyncClient,
  tenantId: string,
): Promise<string | Response> {
  const { data: integration, error: integrationError } = await supabase
    .from("tenant_integrations")
    .select("api_key, is_active")
    .eq("tenant_id", tenantId)
    .eq("integration_type", "manychat")
    .single();
  if (integrationError || !integration) {
    return respond(
      { error: "ManyChat integration not found", details: integrationError },
      400,
    );
  }
  if (!integration.is_active) {
    return respond({ error: "ManyChat integration is not active" }, 400);
  }
  return integration.api_key;
}
