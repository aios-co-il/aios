import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { serviceClient } from "../_shared/supabase-clients.ts";
import { withGoogleToken } from "../_shared/google-oauth/integration-tokens.ts";
import { refreshGoogleAccessToken } from "../_shared/google-oauth/refresh-access-token.ts";
import { type GadsAuth, gadsAuthFromIntegration } from "./gads-auth.ts";

/** Read the same legacy integration fields after resolving stored Vault tokens. */
export async function getGadsAuth(
  supabase: SupabaseClient,
  tenant_id: string,
): Promise<{
  access_token?: string;
  developer_token?: string;
  login_customer_id?: string;
  refresh_token?: string;
  client_id?: string;
  client_secret?: string;
} | null> {
  const { data: stored } = await supabase
    .from("tenant_integrations")
    .select("id, api_key, additional_config")
    .eq("tenant_id", tenant_id)
    .eq("integration_type", "google_ads")
    .eq("is_active", true)
    .limit(1)
    .maybeSingle();
  const data = await withGoogleToken(serviceClient(), stored);
  if (!data) {
    return null;
  }
  return gadsAuthFromIntegration(data, {
    developerToken: Deno.env.get("GOOGLE_ADS_DEVELOPER_TOKEN"),
    clientId: Deno.env.get("GOOGLE_CLIENT_ID"),
    clientSecret: Deno.env.get("GOOGLE_CLIENT_SECRET"),
  });
}

/** Exchange the configured refresh token when the required credentials exist. */
export async function exchangeAccessToken(
  auth: GadsAuth | null,
): Promise<string | null> {
  if (!auth?.refresh_token || !auth?.client_id || !auth?.client_secret) {
    return null;
  }
  const { data } = await refreshGoogleAccessToken(
    { clientId: auth.client_id, clientSecret: auth.client_secret },
    auth.refresh_token,
  );
  return data.access_token || null;
}
