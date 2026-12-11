import { isRecord } from "../../_shared/ads-sync/is-record.ts";
import { withGoogleTokens } from "../../_shared/google-oauth/integration-tokens.ts";
import {
  type DbClient,
  serviceClient,
} from "../../_shared/supabase-clients.ts";
import type { Database, Json } from "../../_shared/database.types.ts";
import type { GaTable } from "../table.ts";

/** A tenant_integrations row, its tokens read from Vault. */
export type GaIntegration =
  Database["public"]["Tables"]["tenant_integrations"]["Row"];

/** OAuth settings of a connection, edited in place as tokens refresh. */
export type GaSettings = { [key: string]: Json | undefined };

/** The connection the table names, with the token the sync will use. */
export type StoredConnection = {
  integration: GaIntegration;
  accessToken: string;
  settings: GaSettings;
};

/** The table's stored connection; it may be repointed later (resolve-access). */
export async function openStoredConnection(
  supabase: DbClient,
  table: GaTable,
): Promise<StoredConnection> {
  const { data: initialIntegration, error: integrationError } = await supabase
    .from("tenant_integrations")
    .select("*")
    .eq("id", table.integrationId)
    .single();

  if (integrationError || !initialIntegration) {
    throw new Error("Integration not found");
  }
  const [integration] = await withGoogleTokens(serviceClient(), [
    initialIntegration,
  ]);

  return {
    integration,
    accessToken: integration.api_key ?? "",
    settings: settingsCopy(integration),
  };
}

/** A copy of a connection's settings, so refreshes do not edit the row. */
export function settingsCopy(integration: GaIntegration): GaSettings {
  return { ...(isRecord(integration.settings) ? integration.settings : {}) };
}

/** The OAuth client credentials of this project. */
export function googleClient() {
  return {
    clientId: Deno.env.get("GOOGLE_CLIENT_ID") ?? "",
    clientSecret: Deno.env.get("GOOGLE_CLIENT_SECRET") ?? "",
  };
}
