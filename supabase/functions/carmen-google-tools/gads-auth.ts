/** The organization's Google Ads connection, as carmen-google-tools signs in with it. */
import { googleAdsCustomerCredentials } from "../_shared/google-oauth/google-ads-connection.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";

export type GadsAuth = {
  refresh_token?: string;
  login_customer_id?: string;
  developer_token?: string;
  client_id?: string;
  client_secret?: string;
};

/** A failed read is told apart from an organization without a connection (auth null). */
type GadsAuthLookup = { ok: true; auth: GadsAuth | null } | { ok: false };

/** Reads how the tenant signs in to Google Ads for the customer. `db` must be a service-role client. */
export async function readGadsAuth(
  db: DbClient,
  tenantId: string,
  customerId: unknown,
): Promise<GadsAuthLookup> {
  try {
    return { ok: true, auth: await loadGadsAuth(db, tenantId, customerId) };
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
  customerId: unknown,
): Promise<GadsAuth | null> {
  const credentials = await googleAdsCustomerCredentials(
    db,
    [tenantId],
    customerId,
  );
  if (!credentials) {
    return null;
  }

  return {
    refresh_token: credentials.refreshToken,
    login_customer_id: credentials.loginCustomerId,
    developer_token: Deno.env.get("GOOGLE_ADS_DEVELOPER_TOKEN"),
    client_id: Deno.env.get("GOOGLE_CLIENT_ID"),
    client_secret: Deno.env.get("GOOGLE_CLIENT_SECRET"),
  };
}
