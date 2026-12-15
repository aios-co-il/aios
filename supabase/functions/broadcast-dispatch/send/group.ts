// A WhatsApp group recipient (entity_type 'wa_group'): r.phone holds the
// group_chat_id (e.g. "120363416882903532@g.us"), r.entity_id the
// whatsapp_groups id.
import type { DbClient } from "../../_shared/supabase-clients.ts";
import type { Broadcast, Recipient, SendOutcome } from "../types.ts";
import { invokeEdgeFn, outcome, thrownOutcome } from "./edge-call.ts";
import { greenLine, sendGreenImage } from "./green-image.ts";

/** Sends the group the message (or image with caption) on its provider. */
export async function sendToGroup(
  db: DbClient,
  b: Broadcast,
  r: Recipient,
  body: string,
): Promise<SendOutcome> {
  const groupId = r.entity_id;
  const senderUserId = b.created_by;
  if (!senderUserId) {
    return { ok: false, error: "missing_created_by" };
  }
  if (!groupId) {
    return { ok: false, error: "missing_group_entity_id" };
  }
  // Every WhatsApp send of a broadcast is stamped with it, so the client
  // card gets one entry per broadcast per client (AIO-242).
  const stamp = { sendKind: "broadcast", sendRef: b.id };
  try {
    if (b.provider === "manus_wa") {
      const common = {
        groupId,
        tenantId: b.tenant_id,
        integrationId: b.integration_id,
        senderUserId,
        ...stamp,
      };
      return b.media_url
        ? outcome(
            await invokeEdgeFn("send-manus-wa-file", {
              ...common,
              imageUrl: b.media_url,
              caption: body,
            }),
          )
        : outcome(
            await invokeEdgeFn("send-manus-wa-message", {
              ...common,
              message: body,
            }),
          );
    }
    if (b.media_url) {
      return await greenGroupImage(db, b, r, groupId, senderUserId, body);
    }
    return outcome(
      await invokeEdgeFn("send-green-api-message", {
        groupId,
        message: body,
        tenantId: b.tenant_id,
        senderUserId,
        ...stamp,
      }),
    );
  } catch (error) {
    return thrownOutcome(error);
  }
}

/** A Green API group image, logged with the group like the text path. */
async function greenGroupImage(
  db: DbClient,
  b: Broadcast,
  r: Recipient,
  groupId: string,
  senderUserId: string,
  body: string,
): Promise<SendOutcome> {
  const groupChatId = r.phone;
  if (!groupChatId) {
    return { ok: false, error: "missing_group_chat_id" };
  }
  const line = await greenLine(db, b.integration_id);
  if (!line) {
    return { ok: false, error: "green_api_not_configured" };
  }
  return await sendGreenImage(db, line, groupChatId, b.media_url ?? "", body, {
    tenant_id: b.tenant_id,
    group_id: groupId,
    connection_user_id: senderUserId,
    sent_by_user_id: senderUserId,
    message_text: body || "[תמונה]",
    direction: "outbound",
    channel: "whatsapp",
    provider: "green_api",
    send_kind: "broadcast",
    send_ref: b.id,
  });
}
