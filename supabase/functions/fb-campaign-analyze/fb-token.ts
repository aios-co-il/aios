import type { DbClient } from "../_shared/supabase-clients.ts";

/** The tenant's active Facebook token, or the token of the integration it shares from. */
export async function getFbToken(
  supabase: DbClient,
  tenant_id: string,
): Promise<string | null> {
  let { data: integ } = await supabase
    .from("tenant_integrations")
    .select("api_key, shared_from_integration_id")
    .eq("tenant_id", tenant_id)
    .in("integration_type", ["facebook", "facebook_lead_ads"])
    .eq("is_active", true)
    .limit(1)
    .maybeSingle();
  if (integ?.shared_from_integration_id && !integ?.api_key) {
    const { data: src } = await supabase
      .from("tenant_integrations")
      .select("api_key")
      .eq("id", integ.shared_from_integration_id)
      .eq("is_active", true)
      .maybeSingle();
    if (src?.api_key) {
      integ = { ...integ, api_key: src.api_key };
    }
  }
  return integ?.api_key || null;
}

/**
 * The token for the request: the client's own tenant first when a client is
 * named, then the requested tenant.
 */
export async function resolveFbToken(
  supabase: DbClient,
  tenant_id: string,
  client_id: string | undefined,
): Promise<string | null> {
  let tokenTenant = tenant_id;
  if (client_id) {
    const { data: cl } = await supabase
      .from("clients")
      .select("tenant_id")
      .eq("id", client_id)
      .maybeSingle();
    if (cl?.tenant_id) {
      tokenTenant = cl.tenant_id;
    }
  }
  let token = await getFbToken(supabase, tokenTenant);
  if (!token && tokenTenant !== tenant_id) {
    token = await getFbToken(supabase, tenant_id);
  }
  return token;
}
