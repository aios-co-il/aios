/** The agency an imported client opens under when its row names none. */
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";

/** The organization's own agency marked as default, or null. */
export async function defaultAgencyId(
  client: SupabaseClient,
  tenantId: string,
): Promise<string | null> {
  const { data, error } = await client
    .from("agencies")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("is_default", true)
    .limit(1)
    .maybeSingle();
  if (error) {
    throw error;
  }
  return data?.id ?? null;
}
