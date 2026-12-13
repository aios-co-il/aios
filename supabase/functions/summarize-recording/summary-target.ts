// The name a summary is filed under, read with the caller's own client so RLS
// decides what they may see; campaigners and agencies are also tenant-filtered.
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";

export type SummaryTarget = { name: string; agencyId: string | null };

/** The target's display name ("" when it is missing or hidden) and, for staff and agencies, the agency. */
export async function loadSummaryTarget(
  supabase: SupabaseClient,
  targetType: string,
  targetId: string,
  tenantId: string,
): Promise<SummaryTarget> {
  if (targetType === "client") {
    const { data } = await supabase
      .from("clients")
      .select("name")
      .eq("id", targetId)
      .maybeSingle();
    return { name: data?.name || "", agencyId: null };
  }
  if (targetType === "lead") {
    const { data } = await supabase
      .from("leads")
      .select("company_name")
      .eq("id", targetId)
      .maybeSingle();
    return { name: data?.company_name || "", agencyId: null };
  }
  if (targetType === "campaigner") {
    return await campaignerTarget(supabase, targetId, tenantId);
  }
  if (targetType === "agency") {
    const { data } = await supabase
      .from("agencies")
      .select("name")
      .eq("id", targetId)
      .eq("tenant_id", tenantId)
      .maybeSingle();
    return { name: data?.name || "", agencyId: targetId };
  }
  return { name: "", agencyId: null };
}

/** A staff member's name and the tenant's default (else oldest) agency. */
async function campaignerTarget(
  supabase: SupabaseClient,
  targetId: string,
  tenantId: string,
): Promise<SummaryTarget> {
  const { data } = await supabase
    .from("campaigners")
    .select("full_name")
    .eq("id", targetId)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  const { data: agency } = await supabase
    .from("agencies")
    .select("id")
    .eq("tenant_id", tenantId)
    .order("is_default", { ascending: false })
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  return { name: data?.full_name || "", agencyId: agency?.id || null };
}
