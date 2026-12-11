import { manusLineColumns } from "../line-row.ts";
import type { ManusPayload } from "../payload/types.ts";
import { ok } from "../payload/respond.ts";
import type { Contact } from "../turn/contact.ts";
import type { ManusLine, TurnText } from "../turn/context.ts";

/** The client or lead the private message was matched to. */
export type StoredContact = { clientId: string | null; leadId: string | null };

/** Stores the private message under its client or lead: the duplicate's answer, or who it matched. */
export async function storePrivateMessage(
  { supabase, integ, tenantId }: ManusLine,
  payload: ManusPayload,
  contact: Contact,
  { messageId, messageText, voiceMeta }: TurnText,
): Promise<Response | StoredContact> {
  // Dedup by message id
  if (messageId) {
    const { data: existing } = await supabase
      .from("chat_messages")
      .select("id")
      .eq("tenant_id", tenantId)
      .eq("provider", "manus_wa")
      .eq("raw_provider_data->>id", messageId)
      .maybeSingle();
    if (existing) {
      return ok({ received: true, duplicate: true });
    }
  }

  // Look up client/lead by phone (last 9 digits)
  let clientId: string | null = null;
  let leadId: string | null = null;

  const { data: client } = await supabase
    .from("clients")
    .select("id")
    .eq("tenant_id", tenantId)
    .or(
      `phone.ilike.%${contact.normalized}%,phone.ilike.%${contact.counterpartPhone}%`,
    )
    .maybeSingle();
  if (client) {
    clientId = client.id;
  }

  if (!clientId) {
    const { data: lead } = await supabase
      .from("leads")
      .select("id")
      .eq("tenant_id", tenantId)
      .or(
        `phone.ilike.%${contact.normalized}%,phone.ilike.%${contact.counterpartPhone}%`,
      )
      .maybeSingle();
    if (lead) {
      leadId = lead.id;
    }
  }

  const { error: insertError } = await supabase.from("chat_messages").insert({
    client_id: clientId,
    lead_id: leadId,
    tenant_id: tenantId,
    ...manusLineColumns(integ, tenantId),
    message_text: messageText,
    direction: contact.isOutgoingFromPhone ? "outbound" : "inbound",
    channel: "whatsapp",
    sender_phone: contact.counterpartPhone,
    raw_provider_data: { ...(payload || {}), _voice: voiceMeta },
  });

  if (insertError) {
    console.error("Failed to insert chat_messages:", insertError);
    throw insertError;
  }
  return { clientId, leadId };
}
