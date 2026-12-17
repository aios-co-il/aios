import { type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

/** Load the tenant's Meta token, including the source connection it borrows from. */
export async function getFbToken(
  supabase: SupabaseClient,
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
    // tenant-scope: this source id comes only from the active tenant integration resolved above.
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
