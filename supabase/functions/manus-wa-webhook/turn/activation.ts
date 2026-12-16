import { pickObj } from "../payload/pick-obj.ts";
import type { ManusEvent } from "../payload/normalize.ts";
import { completeActivation } from "./activation-complete.ts";
import type { Contact } from "./contact.ts";
import type { ManusLine, TurnText } from "./context.ts";

/**
 * Completes a pending activation the message answers: the answer to send, or
 * null when it answers none.
 */
export async function answerActivation(
  line: ManusLine,
  { payload, msgContainer }: ManusEvent,
  contact: Contact,
  { messageText }: TurnText,
): Promise<Response | null> {
  const { supabase, tenantId } = line;
  // ACTIVATION HANDSHAKE: an unresolved-LID private message may be the reply to
  // a "you were authorized" activation message (sent by carmen-activate-phone
  // when a phone is added to carmen_allowed_phones). A reply carrying the
  // one-time code — or quoting the activation message — proves the sender owns
  // the allow-listed number, so we learn the LID→phone mapping permanently.
  if (
    !contact.isGroup &&
    contact.isLidEvent &&
    !contact.isOutgoingFromPhone &&
    !contact.lidAutoResolved &&
    messageText.trim()
  ) {
    try {
      const pendingSince = new Date(
        Date.now() - 48 * 60 * 60 * 1000,
      ).toISOString();
      const pendingRes = await supabase
        .from("wa_pending_activations")
        .select("id, phone, code, activation_message_id, group_chat_id")
        .eq("tenant_id", tenantId)
        .eq("status", "pending")
        .gte("created_at", pendingSince)
        .limit(10);
      const pendingErr = pendingRes.error;
      let pendings =
        pendingRes.data?.map((row) => ({
          id: row.id,
          phone: row.phone,
          code: row.code,
          activation_message_id: row.activation_message_id,
          group_chat_id: "group_chat_id" in row ? row.group_chat_id : null,
        })) ?? null;
      if (pendingErr) {
        const fallback = await supabase
          .from("wa_pending_activations")
          .select("id, phone, code, activation_message_id")
          .eq("tenant_id", tenantId)
          .eq("status", "pending")
          .gte("created_at", pendingSince)
          .limit(10);
        pendings =
          fallback.data?.map((row) => ({ ...row, group_chat_id: null })) ??
          null;
      } else {
        pendings = (pendings || []).filter((row) => !row.group_chat_id);
      }
      if (pendings && pendings.length > 0) {
        const quotedId = String(
          payload.quotedMsgId ||
            payload.quotedMessageId ||
            pickObj(payload.quotedMsg)?.id ||
            pickObj(msgContainer.contextInfo)?.stanzaId ||
            "",
        );
        const hit = pendings.find(
          (p: { code: string | null; activation_message_id: string | null }) =>
            (p.code &&
              new RegExp(`(^|\\D)${p.code}(\\D|$)`).test(messageText)) ||
            (p.activation_message_id &&
              quotedId &&
              p.activation_message_id === quotedId),
        );
        if (hit) {
          return await completeActivation(line, contact, hit);
        }
      }
    } catch (e) {
      console.error(
        "[manus-wa] activation check failed (continuing):",
        String(e),
      );
    }
  }
  return null;
}
