import type { DbClient } from "../../_shared/supabase-clients.ts";

/** The integration fields the token lookup reads. */
export type TokenSource = {
  api_key: string | null;
  shared_from_integration_id: string | null;
};

/** The integration's Facebook token: its source's when it is a shared connection that has one, else its own. */
export async function integrationToken(
  db: DbClient,
  integration: TokenSource,
): Promise<string | null> {
  let accessToken = integration.api_key;
  if (integration.shared_from_integration_id) {
    const { data: sourceIntegration } = await db
      .from("tenant_integrations")
      .select("api_key")
      .eq("id", integration.shared_from_integration_id)
      .single();

    if (sourceIntegration?.api_key) {
      accessToken = sourceIntegration.api_key;
    }
  }
  return accessToken;
}
