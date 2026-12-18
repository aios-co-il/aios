// A private chat's message belongs to the tenant's client, else lead, whose
// phone matches (on its last 9 digits). An incoming message only matches a
// contact whose active chat provider is Green API.
import { fetchWhatsAppAvatar } from "../green-api/api.ts";
import type { InboundMessage } from "../message/inbound-message.ts";
import type { WebhookCall } from "../request/webhook-call.ts";

export type ChatContact = { clientId: string | null; leadId: string | null };

/** The contact, or the reason the message is dropped as blocked. */
export async function findChatContact(
  call: WebhookCall,
  message: InboundMessage,
): Promise<ChatContact | { blocked: string }> {
  if (await isBlocked(call, "sender_phone", message.phoneNumber)) {
    return { blocked: "Sender is blocked by phone" };
  }

  const client = await matchByPhone(call, message, "clients");
  if (client) {
    if (await isBlocked(call, "client_id", client.id)) {
      return { blocked: "Client is blocked" };
    }
    await refreshAvatar(call, message, "clients", client.id);
    return { clientId: client.id, leadId: null };
  }

  const lead = await matchByPhone(call, message, "leads");
  if (lead) {
    if (await isBlocked(call, "lead_id", lead.id)) {
      return { blocked: "Lead is blocked" };
    }
    await refreshAvatar(call, message, "leads", lead.id);
    return { clientId: null, leadId: lead.id };
  }

  return { clientId: null, leadId: null };
}

/** The tenant's client or lead with this phone. */
async function matchByPhone(
  call: WebhookCall,
  message: InboundMessage,
  table: "clients" | "leads",
): Promise<{ id: string } | null> {
  const { normalizedPhone, phoneNumber } = message;
  let query = call.supabaseClient
    .from(table)
    .select("id")
    .eq("tenant_id", call.tenantId)
    .or(`phone.ilike.%${normalizedPhone}%,phone.ilike.%${phoneNumber}%`);

  // Only filter by provider for incoming messages
  if (call.isIncoming) {
    query = query.eq("active_chat_provider", "green_api");
  }

  const { data } = await query.maybeSingle();
  return data;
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

/** Stores the contact's WhatsApp avatar when it has none yet. */
async function refreshAvatar(
  call: WebhookCall,
  message: InboundMessage,
  table: "clients" | "leads",
  id: string,
): Promise<void> {
  const { supabaseClient, apiToken, instanceId } = call;
  const { data: contactData } = await supabaseClient
    .from(table)
    .select("whatsapp_avatar_url")
    .eq("id", id)
    .single();

  if (contactData?.whatsapp_avatar_url || !apiToken) {
    return;
  }
  const avatarUrl = await fetchWhatsAppAvatar(
    instanceId,
    apiToken,
    message.senderData.chatId,
  );
  if (avatarUrl) {
    await supabaseClient
      .from(table)
      .update({ whatsapp_avatar_url: avatarUrl })
      .eq("id", id);
  }
}
