// When a shared line's Carmen belongs to a grantee tenant, the message is
// also stored on that tenant, matched to its own client or lead, so Carmen's
// chat history there holds it.
import { messageText } from "../../_shared/meta-whatsapp.ts";
import { matchContact } from "../messages/match-contact.ts";
import type {
  StoredMessage,
  WebhookMessage,
  ContactNames,
} from "../messages/webhook-message.ts";
import type { LineChange } from "../request/line-change.ts";
import { timestampIso } from "../timestamp.ts";
import type { CarmenTarget } from "./pinned-target.ts";

/** Copies the message to the target tenant; false when that tenant blocks it. */
export async function copyToTargetTenant(
  { admin, integration }: LineChange,
  item: WebhookMessage,
  stored: StoredMessage,
  target: CarmenTarget,
  contactNames: ContactNames,
): Promise<boolean> {
  const { clientId, leadId } = await matchContact(
    admin,
    target.tenantId,
    stored.suffix,
    false,
  );

  const { data: targetBlocked } = await admin
    .from("blocked_contacts")
    .select("id")
    .eq("tenant_id", target.tenantId)
    .eq("sender_phone", item.peerPhone)
    .limit(1)
    .maybeSingle();
  if (targetBlocked) {
    return false;
  }

  const { error: copyError } = await admin.from("chat_messages").insert({
    client_id: clientId,
    lead_id: leadId,
    tenant_id: target.tenantId,
    connection_user_id: target.userId,
    integration_id: integration.id,
    message_text: messageText(item.message),
    direction: "inbound",
    channel: "whatsapp",
    provider: "meta_whatsapp",
    sender_phone: item.peerPhone,
    sender_name: contactNames.get(item.peerPhone) || null,
    is_blocked: false,
    created_at: timestampIso(item.message.timestamp),
    raw_provider_data: {
      ...stored.rawProviderData,
      idMessage: `${stored.messageId}:tenant:${target.tenantId}`,
      source_provider_message_id: stored.messageId,
      shared_integration_owner_tenant_id: integration.tenant_id,
    },
  });
  if (copyError) {
    throw copyError;
  }
  return true;
}
