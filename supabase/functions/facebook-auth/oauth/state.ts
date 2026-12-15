import type { FbDb, OAuthStateValue } from "../context.ts";

/** A verified state: the tenant it was issued for and what get_auth_url stored. */
export type TakenState = { tenantId: string; value: OAuthStateValue };

/** The stored value of a `<tenant>:<token>` state, deleted so it works once; null when unknown. */
export async function takeOAuthState(
  supabase: FbDb,
  state: string,
): Promise<TakenState | null> {
  const [tenantId, stateToken] = state.split(":");
  const settingKey = `facebook_oauth_state_${stateToken}`;

  const { data: stateData } = await supabase
    .from("tenant_settings")
    .select("setting_value")
    .eq("tenant_id", tenantId)
    .eq("setting_key", settingKey)
    .single();
  if (!stateData) {
    return null;
  }

  await supabase
    .from("tenant_settings")
    .delete()
    .eq("tenant_id", tenantId)
    .eq("setting_key", settingKey);
  return { tenantId, value: stateData.setting_value };
}
