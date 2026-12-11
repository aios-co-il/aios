import {
  isUsableLidKey,
  looksLikeRealPhone,
} from "../../_shared/carmen-private-routing.ts";
import { isUnresolvedGroupAuthor } from "../group-author.ts";
import { pickObj } from "../payload/pick-obj.ts";
import type { ManusLine } from "../turn/context.ts";
import type { GroupTurn } from "./turn.ts";

/** Takes an unnamed author from Green API's copy of the same group message. */
export async function pairGroupAuthor(
  { supabase, connectionUserId }: ManusLine,
  turn: GroupTurn,
): Promise<void> {
  const {
    groupChatId,
    groupTenantId,
    messageId,
    messageText,
    lidDigitsForMap,
  } = turn;
  // Some Manus group events omit author/participant entirely, or deliver only
  // an unresolved @lid. Green API sees the same WhatsApp message with
  // senderData.sender, so reuse that canonical participant instead of passing
  // the group id (or LID digits) into the authorization layer. Prefer provider
  // message id; fall back to the same body within a short window for gateways
  // that use different ids. Wait briefly — Green API often arrives after Manus.
  if (isUnresolvedGroupAuthor(turn.authorPhone, groupChatId)) {
    await new Promise((resolve) => setTimeout(resolve, 2600));
    try {
      const since = new Date(Date.now() - 2 * 60 * 1000).toISOString();
      const groupDigits = groupChatId.split("@")[0].replace(/\D/g, "");
      const { data: wgRow } = await supabase
        .from("whatsapp_groups")
        .select("id")
        .eq("tenant_id", groupTenantId)
        .eq("group_chat_id", groupChatId)
        .maybeSingle();
      const groupDbId = wgRow?.id as string | undefined;

      /** Green API's recent rows of this group. */
      function basePairedQuery() {
        let q = supabase
          .from("chat_messages")
          .select("sender_phone, raw_provider_data, created_at")
          .eq("provider", "green_api")
          .gte("created_at", since)
          .order("created_at", { ascending: false })
          .limit(10);
        if (groupDbId) {
          q = q.eq("group_id", groupDbId);
        }
        return q;
      }

      let pairedQuery = basePairedQuery();
      pairedQuery = messageId
        ? pairedQuery.eq("raw_provider_data->>idMessage", messageId)
        : pairedQuery.eq("message_text", messageText);
      let { data: paired } = await pairedQuery;
      if ((!paired || paired.length === 0) && messageText) {
        const fallback = await basePairedQuery().eq(
          "message_text",
          messageText,
        );
        paired = fallback.data;
      }
      for (const row of paired || []) {
        const participant = String(
          pickObj(pickObj(row?.raw_provider_data)?.senderData)?.sender ||
            row?.sender_phone ||
            "",
        )
          .split("@")[0]
          .replace(/\D/g, "");
        if (
          participant &&
          participant !== groupDigits &&
          looksLikeRealPhone(participant)
        ) {
          if (
            isUsableLidKey(lidDigitsForMap) &&
            lidDigitsForMap !== participant
          ) {
            supabase
              .from("wa_lid_map")
              .upsert(
                {
                  lid: lidDigitsForMap,
                  phone: participant,
                  connection_user_id: connectionUserId,
                  source: "green_api_pair",
                },
                { onConflict: "lid" },
              )
              .then(
                () => {},
                () => {},
              );
          }
          turn.authorPhone = participant;
          console.log(
            "[manus-wa group] author resolved from paired Green API event",
            {
              messageId,
              phone: turn.authorPhone,
              lid: lidDigitsForMap || null,
            },
          );
          break;
        }
      }
    } catch (err) {
      console.error("[manus-wa group] paired author resolution failed:", err);
    }
  }
}
