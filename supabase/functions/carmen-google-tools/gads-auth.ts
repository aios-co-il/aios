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
  try {
    return { ok: true, auth: await loadGadsAuth(db, tenantId) };
  } catch (error) {
    console.error(
      "[carmen-google-tools] Google Ads connection lookup failed:",
      error instanceof Error ? error.message : error,
    );
    return { ok: false };
  }
}

/** The connection's credentials, or null when the tenant has none; a failed read throws. */
async function loadGadsAuth(
  db: DbClient,
  tenantId: string,
): Promise<GadsAuth | null> {
  const { data: stored, error } = await db
    .from("tenant_integrations")
    .select("id, settings")
    .eq("tenant_id", tenantId)
    .eq("integration_type", "google_ads")
    .eq("is_active", true)
    .limit(1)
    .maybeSingle();
  if (error) {
    throw new Error(error.message);
  }

  const integration = await withGoogleToken(db, stored);
  if (!integration) {
    return null;
  }
  const { refreshToken, loginCustomerId } = googleAdsCredentials(integration);

  return {
    refresh_token: refreshToken,
    login_customer_id: loginCustomerId,
    developer_token: Deno.env.get("GOOGLE_ADS_DEVELOPER_TOKEN"),
    client_id: Deno.env.get("GOOGLE_CLIENT_ID"),
    client_secret: Deno.env.get("GOOGLE_CLIENT_SECRET"),
  };
}
