/* eslint-disable @typescript-eslint/no-explicit-any */

/** The org's active Facebook token, or the token of the connection it is shared from. */
export async function getMetaToken(
  supabase: any,
  tenantId: string,
): Promise<string | null> {
  let { data } = await supabase
    .from("tenant_integrations")
    .select("api_key, shared_from_integration_id")
    .eq("tenant_id", tenantId)
    .in("integration_type", ["facebook", "facebook_lead_ads"])
    .eq("is_active", true)
    .limit(1)
    .maybeSingle();
  if (data && !data.api_key && data.shared_from_integration_id) {
    const source = await supabase
      .from("tenant_integrations")
      .select("api_key")
      .eq("id", data.shared_from_integration_id)
      .eq("is_active", true)
      .maybeSingle();
    if (source.data?.api_key) {
      data = { ...data, api_key: source.data.api_key };
    }
  }
  return data?.api_key || null;
}
