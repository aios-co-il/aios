/** The organization's Google Ads connection, as carmen-google-tools signs in with it. */
import { googleAdsCredentials } from "../_shared/google-oauth/google-ads-config.ts";
import { withGoogleToken } from "../_shared/google-oauth/integration-tokens.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";

export type GadsAuth = {
  refresh_token?: string;
  login_customer_id?: string | number;
  developer_token?: string;
  client_id?: string;
  client_secret?: string;
};

/** A failed read is told apart from an organization without a connection (auth null). */
type GadsAuthLookup = { ok: true; auth: GadsAuth | null } | { ok: false };

/** Reads the tenant's active Google Ads connection. `db` must be a service-role client. */
export async function readGadsAuth(
  db: DbClient,
  tenantId: string,
): Promise<GadsAuthLookup> {
  const { data: stored, error } = await db
    .from("tenant_integrations")
    .select("id, settings, api_key")
    .eq("tenant_id", tenantId)
    .eq("integration_type", "google_ads")
    .eq("is_active", true)
    .limit(1)
    .maybeSingle();
  if (error) {
    console.error(
      "[carmen-google-tools] Google Ads connection lookup failed:",
      error.message,
    );
    return { ok: false };
  }

  const integration = await withGoogleToken(db, stored);
  if (!integration) {
    return { ok: true, auth: null };
  }
  const { refreshToken, loginCustomerId } = googleAdsCredentials(integration);

  return {
    ok: true,
    auth: {
      refresh_token: refreshToken,
      login_customer_id: loginCustomerId,
      developer_token: Deno.env.get("GOOGLE_ADS_DEVELOPER_TOKEN"),
      client_id: Deno.env.get("GOOGLE_CLIENT_ID"),
      client_secret: Deno.env.get("GOOGLE_CLIENT_SECRET"),
    },
  };
}
