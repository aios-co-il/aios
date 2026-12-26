import { normalizedPhoneCandidates } from "../_shared/meta-whatsapp.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";

/** Fewer digits than this are not a full phone, so they match no sender. */
const MIN_PHONE_DIGITS = 9;

/**
 * Whether the lead sent a message at or after `since`: one stored on the lead,
 * or a private one from the lead's phone. The WhatsApp webhooks store a message
 * without a lead when the phone is saved with dashes, or belongs to more than
 * one lead or to a client, so the lead id alone misses those replies.
 */
export async function leadRepliedSince(
  supabase: DbClient,
  tenantId: string,
  leadId: string,
  since: string,
): Promise<boolean> {
  const { data: linked, error: linkedError } = await supabase
    .from("chat_messages")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("lead_id", leadId)
    .eq("direction", "inbound")
    .gte("created_at", since)
    .limit(1);
  if (linkedError) {
    throw linkedError;
  }
  if (linked.length > 0) {
    return true;
  }

  const phones = await leadPhoneForms(supabase, tenantId, leadId);
  if (phones.length === 0) {
    return false;
  }
  const { data: fromPhone, error: phoneError } = await supabase
    .from("chat_messages")
    .select("id")
    .eq("tenant_id", tenantId)
    .in("sender_phone", phones)
    .is("group_id", null)
    .eq("direction", "inbound")
    .gte("created_at", since)
    .limit(1);
  if (phoneError) {
    throw phoneError;
  }
  return fromPhone.length > 0;
}

/** The forms a message's sender_phone can hold for the lead's phone. */
async function leadPhoneForms(
  supabase: DbClient,
  tenantId: string,
  leadId: string,
): Promise<Array<string>> {
  const { data, error } = await supabase
    .from("leads")
    .select("phone")
    .eq("tenant_id", tenantId)
    .eq("id", leadId)
    .maybeSingle();
  if (error) {
    throw error;
  }
  return normalizedPhoneCandidates(data?.phone).filter(
    (form) => form.length >= MIN_PHONE_DIGITS,
  );
}
