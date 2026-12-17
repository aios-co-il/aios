import type { DbClient } from "../_shared/supabase-clients.ts";

/** Read the configured Meta token, retaining the shared integration fallback. */
async function getFbToken(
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

/** Prefer client-owning tenant token (shared/partner orgs), then caller tenant. */
export async function resolveFbToken(
  supabase: DbClient,
  tenant_id: string,
  client_id?: string | null,
): Promise<string | null> {
  if (client_id) {
    const { data: cl } = await supabase
      .from("clients")
      .select("tenant_id")
      .eq("id", client_id)
      .maybeSingle();
    if (cl?.tenant_id) {
      const t = await getFbToken(supabase, cl.tenant_id);
      if (t) {
        return t;
      }
    }
  }
  return getFbToken(supabase, tenant_id);
}
