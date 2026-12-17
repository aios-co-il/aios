import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import type { Database } from "../_shared/database.types.ts";

type ControlDb = ReturnType<typeof createClient<Database>>;

/** Load the tenant's Meta token, including the source connection it borrows from. */
export async function getFbToken(
  supabase: ControlDb,
  tenant_id: string,
): Promise<string | null> {
  const { data: ownIntegration, error: integrationError } = await supabase
    .from("tenant_integrations")
    .select("api_key, shared_from_integration_id")
    .eq("tenant_id", tenant_id)
    .in("integration_type", ["facebook", "facebook_lead_ads"])
    .eq("is_active", true)
    .limit(1)
    .maybeSingle();
  let integ = ownIntegration;
  if (integrationError) {
    console.error(
      "[fb-campaign-control] integration lookup failed",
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
        "[fb-campaign-control] shared integration lookup failed",
        sourceError,
      );
      return null;
    }
    if (src?.api_key) {
      integ = { ...integ, api_key: src.api_key };
    }
  }
  return integ?.api_key || null;
}
