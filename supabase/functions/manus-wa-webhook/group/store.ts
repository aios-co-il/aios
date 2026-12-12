import { observeManusGroupMember } from "../../_shared/carmen-observe-group-member.ts";
import { manusLineColumns } from "../line-row.ts";
import type { ManusPayload } from "../payload/types.ts";
import type { Contact } from "../turn/contact.ts";
import type { ManusLine } from "../turn/context.ts";
import { groupRowId } from "./register.ts";
import type { GroupTurn } from "./turn.ts";

/** Stores the group message for audit and author pairing, and observes its author. */
export async function storeGroupTurn(
  line: ManusLine,
  payload: ManusPayload,
  contact: Contact,
  turn: GroupTurn,
): Promise<void> {
  const { supabase, integ } = line;
  const {
    groupChatId,
    groupTenantId,
    messageText,
    voiceMeta,
    senderName,
    authorRaw,
    authorPhone,
  } = turn;
  // Persist group turn for audit + Green-API author pairing (private path inserts below).
  if (messageText?.trim()) {
    try {
      const wgId = await groupRowId(line, payload, turn);
      if (wgId) {
        const { error: groupInsertErr } = await supabase
          .from("chat_messages")
          .insert({
            group_id: wgId,
            tenant_id: groupTenantId,
            ...manusLineColumns(integ, groupTenantId),
            message_text: messageText,
            direction: contact.isOutgoingFromPhone ? "outbound" : "inbound",
            channel: "whatsapp",
            sender_phone: authorPhone || null,
            sender_name: senderName,
            raw_provider_data: {
              ...(payload || {}),
              _voice: voiceMeta,
              _group_author_raw: authorRaw || null,
            },
          });
        if (groupInsertErr) {
          console.warn(
            "[manus-wa group] chat_messages insert failed (non-fatal):",
            groupInsertErr.message,
          );
        } else {
          console.log("[manus-wa group] chat_messages saved", {
            groupChatId,
            authorPhone,
            groupId: wgId,
          });
        }

        // Map members from Carmen's Manus group traffic (for identity when addressed).
        if (
          !contact.isOutgoingFromPhone &&
          (authorPhone || /@lid/i.test(authorRaw || ""))
        ) {
          try {
            const observed = await observeManusGroupMember(supabase, {
              tenantId: groupTenantId,
              groupId: wgId,
              groupChatId,
              phone: authorPhone || null,
              whatsappLid: /@lid/i.test(authorRaw || "") ? authorRaw : null,
              whatsappName: senderName,
              source: "manus_wa",
            });
            console.log("[manus-wa group] member observed", observed);
          } catch (observeErr) {
            console.warn(
              "[manus-wa group] member observe failed (non-fatal):",
              observeErr,
            );
          }
        }
      }
    } catch (insertErr) {
      console.warn(
        "[manus-wa group] chat_messages insert error (non-fatal):",
        insertErr,
      );
    }
  }
}
