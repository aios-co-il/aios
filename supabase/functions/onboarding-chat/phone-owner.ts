import type { DbClient } from "../_shared/supabase-clients.ts";
import { phoneMatchKey } from "../_shared/telephony/phone.ts";

/** The card of the org that has the visitor's phone: a client comes before a lead. */
export type PhoneOwner =
  | { kind: "client"; id: string }
  | { kind: "lead"; phone: string | null; email: string | null }
  | { kind: "none" };

/**
 * Who in the link's org already has this phone (find_phone_owner, the match the phone webhooks
 * use). For a lead, the phone and e-mail as its card spells them, which is how
 * webhook-lead-intake recognises it. The visitor typed the phone and nobody checked it, so what is
 * found here is never told to him. Throws when a lookup fails.
 */
export async function findPhoneOwner(
  db: DbClient,
  tenantId: string,
  phone: string,
): Promise<PhoneOwner> {
  const key = phoneMatchKey(phone);
  if (!key) {
    return { kind: "none" };
  }
  const { data, error } = await db.rpc("find_phone_owner", {
    p_tenant_id: tenantId,
    p_match_key: key,
  });
  if (error) {
    throw new Error(`phone owner lookup failed: ${error.message}`);
  }
  const owner = data?.[0];
  if (owner?.client_id) {
    return { kind: "client", id: owner.client_id };
  }
  if (!owner?.lead_id) {
    return { kind: "none" };
  }
  const { data: lead, error: leadError } = await db
    .from("leads")
    .select("phone, email")
    .eq("tenant_id", tenantId)
    .eq("id", owner.lead_id)
    .maybeSingle();
  if (leadError) {
    throw new Error(`lead lookup failed: ${leadError.message}`);
  }
  return lead
    ? { kind: "lead", phone: lead.phone, email: lead.email }
    : { kind: "none" };
}
