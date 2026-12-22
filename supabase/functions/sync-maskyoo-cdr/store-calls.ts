// Saving CDR rows into the tenant's call_logs: a row whose Maskyoo id the
// tenant already logged is updated, any other is inserted, each matched to
// the tenant's lead or else client by the callee's (or caller's) last 9 digits.
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import { callLogPayload, type CdrRow, normalizePhone } from "./cdr-row.ts";

/** The tenant's lead, or else client, whose phone ends with the row's number. */
async function matchContact(
  supabase: SupabaseClient,
  tenantId: string,
  r: CdrRow,
): Promise<{ lead_id: string | null; client_id: string | null }> {
  const targetPhone = normalizePhone(r.cdr_ddi) || normalizePhone(r.cdr_ani);
  if (!targetPhone) {
    return { lead_id: null, client_id: null };
  }
  const last9 = targetPhone.slice(-9);
  const { data: lead } = await supabase
    .from("leads")
    .select("id")
    .eq("tenant_id", tenantId)
    .ilike("phone", `%${last9}`)
    .maybeSingle();
  if (lead?.id) {
    return { lead_id: lead.id, client_id: null };
  }
  const { data: client } = await supabase
    .from("clients")
    .select("id")
    .eq("tenant_id", tenantId)
    .ilike("phone", `%${last9}`)
    .maybeSingle();
  return { lead_id: null, client_id: client ? client.id : null };
}

/** Logs every row with a Maskyoo id and returns how many were inserted and updated. */
export async function storeCalls(
  supabase: SupabaseClient,
  tenantId: string,
  rows: Array<CdrRow>,
): Promise<{ inserted: number; updated: number }> {
  let inserted = 0;
  let updated = 0;
  for (const r of rows) {
    const uniqueid = r.cdr_uniqueid;
    if (!uniqueid) {
      continue;
    }
    const { data: existing } = await supabase
      .from("call_logs")
      .select("id")
      .eq("tenant_id", tenantId)
      .eq("provider", "maskyoo")
      .eq("provider_call_id", uniqueid)
      .maybeSingle();
    const match = await matchContact(supabase, tenantId, r);
    const payload = callLogPayload(tenantId, r, uniqueid, match);
    if (existing) {
      await supabase.from("call_logs").update(payload).eq("id", existing.id);
      updated++;
    } else {
      await supabase.from("call_logs").insert(payload);
      inserted++;
    }
  }
  return { inserted, updated };
}
