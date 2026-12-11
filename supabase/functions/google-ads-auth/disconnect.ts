import { type AdsDb, jsonResponse } from "./context.ts";

/** Turns off the tenant's Google Ads connections, as the caller (RLS applies). */
export async function disconnectGoogleAds(
  supabase: AdsDb,
  tenantId: string,
): Promise<Response> {
  await supabase
    .from("tenant_integrations")
    .update({ is_active: false })
    .eq("tenant_id", tenantId)
    .eq("integration_type", "google_ads");

  return jsonResponse({ success: true });
}
