import type { WebhookDb } from "../context.ts";

/**
 * The page token of the flow's Facebook integration, or of the integration
 * it is shared from; undefined when there is none.
 */
export async function flowAccessToken(
  supabase: WebhookDb,
  fbIntegrationId: string,
): Promise<string | undefined> {
  const { data: fbIntegration } = await supabase
    .from("tenant_integrations")
    .select("api_key, shared_from_integration_id")
    .eq("id", fbIntegrationId)
    .eq("is_active", true)
    .maybeSingle();

  let token = fbIntegration?.api_key;
  if (!token && fbIntegration?.shared_from_integration_id) {
    const { data: srcInt } = await supabase
      .from("tenant_integrations")
      .select("api_key")
      .eq("id", fbIntegration.shared_from_integration_id)
      .maybeSingle();
    token = srcInt?.api_key;
  }
  return token || undefined;
}
