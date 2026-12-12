/** Who a call belongs to: the tenant's lead or client with the caller's phone. */
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";

export type CallTarget = { lead_id: string | null; client_id: string | null };

/** The tenant's lead with the phone's last 9 digits, else its client. */
export async function findCallTarget(
  supabase: SupabaseClient,
  tenant_id: string,
  targetPhone: string | null,
): Promise<CallTarget> {
  let lead_id: string | null = null,
    client_id: string | null = null;
  if (targetPhone) {
    const last9 = targetPhone.slice(-9);
    const { data: lead } = await supabase
      .from("leads")
      .select("id")
      .eq("tenant_id", tenant_id)
      .ilike("phone", `%${last9}`)
      .maybeSingle();
    if (lead) {
      lead_id = lead.id;
    }
    if (!lead_id) {
      const { data: client } = await supabase
        .from("clients")
        .select("id")
        .eq("tenant_id", tenant_id)
        .ilike("phone", `%${last9}`)
        .maybeSingle();
      if (client) {
        client_id = client.id;
      }
    }
  }
  return { lead_id, client_id };
}
