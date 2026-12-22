// A message typed on the phone to a contact is stored as outbound, on the
// client or lead whose phone matches, unless that contact is blocked.
import { fetchContactName } from "../green-api/api.ts";
import type { WebhookCall } from "../request/webhook-call.ts";
import { jsonResponse } from "../respond.ts";
import type { PhoneSentMessage } from "./handle-outgoing-status.ts";

type PhoneContact = {
  clientId: string | null;
  leadId: string | null;
  blocked: boolean;
};

/** Stores the phone-typed message on its contact. */
export async function storePhoneSentContactMessage(
  call: WebhookCall,
  message: PhoneSentMessage,
): Promise<Response> {
  const { supabaseClient, tenantId, connectionUserId, apiToken, instanceId } =
    call;
  const { phoneNumber, messageText } = message;

  const { clientId, leadId, blocked } = await findPhoneContact(call, message);
  if (blocked) {
    return jsonResponse({ success: true, blocked: true });
  }

  // Fetch contact name for outgoing messages to unknown contacts
  let contactName: string | null = null;
  if (!clientId && !leadId && apiToken) {
    contactName = await fetchContactName(
      instanceId,
      apiToken,
      `${phoneNumber}@c.us`,
    );
  }

  const { error: insertError } = await supabaseClient
    .from("chat_messages")
    .insert({
      client_id: clientId,
      lead_id: leadId,
      tenant_id: tenantId,
      message_text: messageText,
      direction: "outbound",
      channel: "whatsapp",
      provider: "green_api",
      sender_phone: phoneNumber,
      sender_name: contactName,
      is_blocked: false,
      connection_user_id: connectionUserId,
      raw_provider_data: message.combinedRawData,
    });

  if (insertError) {
    console.error("❌ Failed to save WhatsApp-sent message:", insertError);
    throw insertError;
  }

  return jsonResponse({
    success: true,
    contactType: clientId ? "client" : leadId ? "lead" : "unknown",
    contactId: clientId || leadId || null,
  });
}

/**
 * The client, else the lead, whose phone matches, and whether it is blocked;
 * an unknown number is blocked by its phone.
 */
async function findPhoneContact(
  call: WebhookCall,
  message: PhoneSentMessage,
): Promise<PhoneContact> {
  const { supabaseClient, tenantId } = call;
  const { normalizedPhone, phoneNumber } = message;
  const phoneFilter = `phone.ilike.%${normalizedPhone}%,phone.ilike.%${phoneNumber}%`;

  const { data: client } = await supabaseClient
    .from("clients")
    .select("id")
    .eq("tenant_id", tenantId)
    .or(phoneFilter)
    .maybeSingle();
  if (client) {
    const blocked = await isBlocked(call, "client_id", client.id);
    return { clientId: client.id, leadId: null, blocked };
  }

  const { data: lead } = await supabaseClient
    .from("leads")
    .select("id")
    .eq("tenant_id", tenantId)
    .or(phoneFilter)
    .maybeSingle();
  if (lead) {
    const blocked = await isBlocked(call, "lead_id", lead.id);
    return { clientId: null, leadId: lead.id, blocked };
  }

  const blocked = await isBlocked(call, "sender_phone", phoneNumber);
  return { clientId: null, leadId: null, blocked };
}

/** True when the connection's blocked_contacts names this contact. */
async function isBlocked(
  call: WebhookCall,
  column: "client_id" | "lead_id" | "sender_phone",
  value: string,
): Promise<boolean> {
  if (!call.connectionUserId) {
    return false;
  }
  const { data: blocked } = await call.supabaseClient
    .from("blocked_contacts")
    .select("id")
    .eq("tenant_id", call.tenantId)
    .eq("connection_user_id", call.connectionUserId)
    .eq(column, value)
    .maybeSingle();
  return Boolean(blocked);
}
