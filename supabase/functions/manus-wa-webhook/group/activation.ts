import { consumeGroupActivation } from "../../_shared/carmen-group-verification.ts";
import type { Contact } from "../turn/contact.ts";
import type { ManusLine } from "../turn/context.ts";
import type { GroupTurn } from "./turn.ts";

/** Binds the author to the phone of a group activation the message completes, and confirms it. */
export async function bindGroupActivation(
  { supabase, integ, connectionUserId }: ManusLine,
  contact: Contact,
  turn: GroupTurn,
): Promise<void> {
  const { groupChatId, groupTenantId, messageText, senderName, authorRaw } =
    turn;
  if (!contact.isOutgoingFromPhone && messageText.trim()) {
    try {
      const { data: boundGroup } = await supabase
        .from("whatsapp_groups")
        .select("id")
        .eq("tenant_id", groupTenantId)
        .eq("group_chat_id", groupChatId)
        .limit(1)
        .maybeSingle();
      const bound = await consumeGroupActivation(supabase, {
        tenantId: groupTenantId,
        groupChatId,
        groupId: boundGroup?.id || null,
        messageText,
        lid: /@lid/i.test(authorRaw || "") ? authorRaw : "",
        senderName,
        connectionUserId,
      });
      if (bound.phone) {
        turn.authorPhone = String(bound.phone).replace(/\D/g, "");
        if (boundGroup?.id) {
          fetch(
            `${Deno.env.get("SUPABASE_URL")}/functions/v1/send-manus-wa-message`,
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}`,
              },
              body: JSON.stringify({
                integrationId: integ.id,
                tenantId: groupTenantId,
                groupId: boundGroup.id,
                senderUserId: connectionUserId,
                message: "זיהיתי אותך ✅",
              }),
            },
          ).catch((sendErr) =>
            console.warn("[manus-wa group] activation confirm failed", sendErr),
          );
        }
      }
    } catch (bindErr) {
      console.warn("[manus-wa group] activation bind failed", bindErr);
    }
  }
}
