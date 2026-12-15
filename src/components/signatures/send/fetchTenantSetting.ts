import { supabase } from "@/integrations/supabase/client";

/** One tenant_settings value, or null when the tenant has none. */
export async function fetchTenantSetting(
  tenantId: string,
  settingKey: string,
): Promise<unknown> {
  const { data, error } = await supabase
    .from("tenant_settings")
    .select("setting_value")
    .eq("tenant_id", tenantId)
    .eq("setting_key", settingKey)
    .maybeSingle();
  if (error) {
    throw error;
  }
  return data?.setting_value ?? null;
}
