import { jsonColumn } from "../../_shared/json-column.ts";
// One message is stored once (by its wamid) on the line's tenant, on the
// client, else lead, whose phone matches, unless that contact is blocked.
import {
  messageText,
  normalizedPhoneCandidates,
} from "../../_shared/meta-whatsapp.ts";
import type { LineChange } from "../request/line-change.ts";
import { timestampIso } from "../timestamp.ts";
import { matchContact } from "./match-contact.ts";
import type {
  ContactNames,
  StoredMessage,
  WebhookMessage,
} from "./webhook-message.ts";

/** What was stored, or null for a duplicate or a blocked contact. */
export async function storeMessage(
  change: LineChange,
  item: WebhookMessage,
  contactNames: ContactNames,
): Promise<StoredMessage | null> {
  const { admin, integration, field, phoneNumberId, wabaId } = change;
  const messageId = String(item.message.id);
  const { data: duplicate } = await admin
    .from("chat_messages")
    .select("id")
    .eq("tenant_id", integration.tenant_id)
    .eq("raw_provider_data->>idMessage", messageId)
    .limit(1)
    .maybeSingle();
  if (duplicate) {
    return null;
  }

  const candidates = normalizedPhoneCandidates(item.peerPhone);
  const suffix =
    candidates.find((candidate) => candidate.length === 9) ??
    candidates[0] ??
    "";
  const { clientId, leadId } = await matchContact(
    admin,
    integration.tenant_id,
    suffix,
  );
  if (await isBlocked(change, item, { clientId, leadId })) {
    return null;
  }

  const rawProviderData = {
    ...item.message,
    idMessage: messageId,
    webhook_field: field,
    webhook_source: item.source,
    phone_number_id: phoneNumberId,
    waba_id: wabaId,
  };
  const { error: insertError } = await admin.from("chat_messages").insert({
    client_id: clientId,
    lead_id: leadId,
    tenant_id: integration.tenant_id,
    connection_user_id: integration.user_id,
    integration_id: integration.id,
    message_text: messageText(item.message),
    direction: item.direction,
    channel: "whatsapp",
    provider: "meta_whatsapp",
    sender_phone: item.peerPhone,
    sender_name: contactNames.get(item.peerPhone) || null,
    is_blocked: false,
    created_at: timestampIso(item.message.timestamp),
    raw_provider_data: jsonColumn(rawProviderData),
  });
  if (insertError) {
    console.error("Failed to store Meta WhatsApp message", insertError);
    throw insertError;
  }
  return { messageId, suffix, rawProviderData };
}

/** True when the line's blocked_contacts names the contact (or its phone). */
async function isBlocked(
  { admin, integration }: LineChange,
  item: WebhookMessage,
  { clientId, leadId }: { clientId: string | null; leadId: string | null },
): Promise<boolean> {
  const blockQuery = admin
    .from("blocked_contacts")
    .select("id")
    .eq("tenant_id", integration.tenant_id)
    .eq("connection_user_id", integration.user_id);
  if (clientId) {
    blockQuery.eq("client_id", clientId);
  } else if (leadId) {
    blockQuery.eq("lead_id", leadId);
  } else {
    blockQuery.eq("sender_phone", item.peerPhone);
  }
  const { data: blocked, error: blockedError } = await blockQuery
    .limit(1)
    .maybeSingle();
  if (blockedError) {
    throw blockedError;
  }
  return Boolean(blocked);
}
