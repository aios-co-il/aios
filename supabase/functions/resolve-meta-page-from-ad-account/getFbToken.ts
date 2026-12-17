import type { DbClient } from "../_shared/supabase-clients.ts";

/** Load the tenant's Meta token, including the source connection it borrows from. */
export async function getFbToken(
  supabase: DbClient,
  tenantId: string,
): Promise<string | null> {
  // Try own integration first, then shared
  const { data: ownIntegration, error: integrationError } = await supabase
    .from("tenant_integrations")
    .select("api_key, shared_from_integration_id")
    .eq("tenant_id", tenantId)
    .in("integration_type", ["facebook", "facebook_lead_ads"])
    .eq("is_active", true)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  let integ = ownIntegration;
  if (integrationError) {
    console.error(
      "[resolve-meta-page-from-ad-account] integration lookup failed",
      integrationError,
    );
    return null;
  }
  if (integ?.shared_from_integration_id && !integ?.api_key) {
    // tenant-scope: this source id comes only from the active tenant integration resolved above.
    const { data: src, error: sourceError } = await supabase
      .from("tenant_integrations")
      .select("api_key")
      .eq("id", integ.shared_from_integration_id)
      .eq("is_active", true)
      .maybeSingle();
    if (sourceError) {
      console.error(
        "[resolve-meta-page-from-ad-account] shared integration lookup failed",
        sourceError,
      );
      return null;
    }
    if (src?.api_key) {
      integ = { ...integ, api_key: src.api_key };
    }
  }
  return integ?.api_key ?? null;
}
