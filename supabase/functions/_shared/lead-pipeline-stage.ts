import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";

/** Fetches the first active pipeline stage key for a tenant, or null when none exist. */
export async function fetchFirstActiveLeadStageKey(
  supabase: SupabaseClient,
  tenantId: string,
): Promise<string | null> {
  const { data: firstStage, error } = await supabase
    .from("lead_pipeline_stages")
    .select("stage_key")
    .eq("tenant_id", tenantId)
    .eq("is_active", true)
    .order("sort_order", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (error) {
    console.error("fetchFirstActiveLeadStageKey failed:", error);
    return null;
  }

  return firstStage?.stage_key ?? null;
}
