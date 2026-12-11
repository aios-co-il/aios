import { isUsableLidKey } from "../../_shared/carmen-private-routing.ts";
import { pickObj } from "../payload/pick-obj.ts";
import { type Contact, setCounterpart } from "./contact.ts";
import type { ManusLine, TurnText } from "./context.ts";

/**
 * Pairs an unresolved inbound LID with Green API's outbound copy of the same
 * message: it was the operator writing from their phone, to that contact.
 */
export async function pairWithGreenOutbound(
  { supabase, tenantId, connectionUserId }: ManusLine,
  contact: Contact,
  { messageId, messageText }: TurnText,
): Promise<void> {
  // Manus sometimes reports manual outgoing phone messages as inbound @lid events.
  // If Green API receives the same WhatsApp message as outbound moments later, use it
  // as the direction/contact source AND route Carmen replies through Green API
  // (so the reply comes from the same WhatsApp number the operator actually used).
  // When the LID was already deterministically resolved (payload field / learned map),
  // the 2.6s pairing wait is pure latency — skip it. Pairing remains for unresolved LIDs
  // (it both fixes direction for own-outbound mirrors and feeds the learned map).
  if (
    !contact.isOutgoingFromPhone &&
    !contact.isGroup &&
    contact.isLidEvent &&
    messageText.trim() &&
    !contact.lidAutoResolved
  ) {
    await new Promise((resolve) => setTimeout(resolve, 2600));
    const { data: greenMatches } = await supabase
      .from("chat_messages")
      .select("sender_phone, raw_provider_data, created_at, connection_user_id")
      .eq("tenant_id", tenantId)
      .eq("provider", "green_api")
      .eq("direction", "outbound")
      .eq("message_text", messageText)
      .gte("created_at", new Date(Date.now() - 2 * 60 * 1000).toISOString())
      .order("created_at", { ascending: false })
      .limit(5);
    const pairedOutgoing =
      (greenMatches || []).find(
        (m: { raw_provider_data: unknown }) =>
          !messageId ||
          String(pickObj(m.raw_provider_data)?.idMessage || "") === messageId,
      ) || greenMatches?.[0];
    if (pairedOutgoing?.sender_phone) {
      contact.isOutgoingFromPhone = true;
      setCounterpart(contact, String(pairedOutgoing.sender_phone));
      contact.sourcePhoneNumber = String(
        pickObj(pickObj(pairedOutgoing.raw_provider_data)?.senderData)
          ?.sender ||
          pickObj(pickObj(pairedOutgoing.raw_provider_data)?.instanceData)
            ?.wid ||
          "",
      )
        .split("@")[0]
        .replace(/[^0-9]/g, "");
      contact.pairedFromGreenApi = true;
      console.log("[manus-wa] paired LID event with Green API outbound", {
        messageId,
        counterpartPhone: contact.counterpartPhone,
        sourcePhoneNumber: contact.sourcePhoneNumber,
      });
      // AUTO LID LEARNING — a successful pairing proves lid↔phone; persist it so
      // future events (any tenant on this system) resolve without pairing or config.
      const learnedLid =
        contact.inboundLidDigits ||
        contact.fromRaw.split("@")[0].replace(/\D/g, "");
      if (
        isUsableLidKey(learnedLid) &&
        learnedLid !== contact.counterpartPhone.replace(/\D/g, "")
      ) {
        supabase
          .from("wa_lid_map")
          .upsert(
            {
              lid: learnedLid,
              phone: contact.counterpartPhone.replace(/\D/g, ""),
              connection_user_id: connectionUserId,
              source: "green_api_pairing",
            },
            { onConflict: "lid" },
          )
          .then(
            () => {},
            () => {},
          );
      }
    }
  }
}
