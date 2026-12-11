import { manusLineRole } from "../../_shared/carmen-connection-role.ts";
import { pickPrivateCarmenTarget } from "../../_shared/carmen-private-routing.ts";
import { handleCarmenMessage } from "../../_shared/carmen.ts";
import { routePrivateMessage } from "../../_shared/project-routes/private.ts";
import { manusPicture } from "../inbound-message.ts";
import type { ManusEvent } from "../payload/normalize.ts";
import { ok } from "../payload/respond.ts";
import type { Contact } from "../turn/contact.ts";
import type { ManusLine, TurnText } from "../turn/context.ts";
import { makeVoiceSender } from "../voice-sender.ts";
import { messageIsVoice } from "../voice/is-voice.ts";
import { skipOutboundToThirdParty } from "./outbound-guard.ts";
import type { StoredContact } from "./store.ts";

/** Hands the private message to a project, or else to Carmen, and answers. */
export async function privateCarmenTurn(
  line: ManusLine,
  { payload, msgContainer }: ManusEvent,
  contact: Contact,
  text: TurnText,
  { clientId, leadId }: StoredContact,
): Promise<Response> {
  const { supabase, integ, tenantId, connectionUserId, inbound } = line;
  const { messageText, resolvedMsg } = text;
  // ===== Carmen WhatsApp session handling =====
  // Private replies stay in the originating counterpart chat (Ana→Ana, David→David).
  // Paired Green-API operator mirrors reply to the operator phone. Never fall back
  // to a hardcoded David chat when the inbound sender is someone else.
  const privateTarget = pickPrivateCarmenTarget({
    pairedFromGreenApi: contact.pairedFromGreenApi,
    sourcePhoneNumber: contact.sourcePhoneNumber,
    counterpartPhone: contact.counterpartPhone,
    isOutgoingFromPhone: contact.isOutgoingFromPhone,
  });
  const carmenTargetPhone = privateTarget.phone || contact.counterpartPhone;
  const chatIdForCarmen = privateTarget.chatId || `${carmenTargetPhone}@c.us`;
  const senderName = (payload.senderName || payload.fromName || null) as
    string | null;

  const connectionRole = manusLineRole(integ.settings);
  // Project words, the owner's default and "קלוד"/"קרסר" skip Carmen (project-routes/private.ts).
  if (!contact.pairedFromGreenApi) {
    const direct = await routePrivateMessage(supabase, {
      tenantId,
      integrationId: integ.id,
      connectionUserId,
      senderPhone: carmenTargetPhone,
      messageText,
      // The configured phone: an outgoing @lid sender's digits are not the line's.
      linePhone: contact.myPhone || null,
      outgoing: contact.isOutgoingFromPhone,
      carmenLine: connectionRole !== "none",
      // Read only if the message goes to a project, with this line's key.
      picture: manusPicture(payload, msgContainer, integ.api_key),
      inbound,
    });
    if (direct.handled) {
      return ok({ received: true, direct: direct.provider });
    }
  }

  const skipped = await skipOutboundToThirdParty(line, contact, text, {
    chatIdForCarmen,
    carmenTargetPhone,
  });
  if (skipped) {
    return skipped;
  }

  let carmenOutcome: string | null = null;
  try {
    const result = await handleCarmenMessage({
      supabase,
      tenantId,
      integrationId: integ.id,
      connectionUserId,
      // integ.user_id is the line's owner (AIO-654).
      followOwnerBrain: true,
      chatId: chatIdForCarmen,
      phoneNumber: carmenTargetPhone,
      sourcePhoneNumber: contact.sourcePhoneNumber,
      senderName,
      messageText,
      isIncoming: !contact.isOutgoingFromPhone,
      isManualOutgoing: contact.isOutgoingFromPhone,
      isGroup: false,
      sourceChannel: "own_instance",
      connectionRole,
      isVoiceMessage: messageIsVoice(payload, msgContainer, resolvedMsg),
      // Read only if the turn reaches Carmen's brain, with this line's key (AIO-683).
      picture: manusPicture(payload, msgContainer, integ.api_key),
      sendVoice: makeVoiceSender(supabase, {
        tenantId,
        integrationId: integ.id,
      }),
    });
    // Replaces the 👀 a listed phone's message got with Carmen's verdict.
    carmenOutcome = await inbound.settleCarmenTurn(result);
    console.log("[carmen-private]", {
      chatId: chatIdForCarmen,
      carmenTargetPhone,
      counterpartPhone: contact.counterpartPhone,
      sourcePhoneNumber: contact.sourcePhoneNumber,
      pairedFromGreenApi: contact.pairedFromGreenApi,
      isOutgoingFromPhone: contact.isOutgoingFromPhone,
      handled: result.handled,
      outcome: "outcome" in result ? result.outcome : undefined,
      reason: "reason" in result ? result.reason : undefined,
      body: String(messageText).slice(0, 60),
    });
  } catch (err) {
    console.error("manus-wa Carmen handler error:", err);
  }

  return ok({
    success: true,
    direction: contact.isOutgoingFromPhone ? "outbound" : "inbound",
    contactType: clientId ? "client" : leadId ? "lead" : "unknown",
    contactId: clientId || leadId || null,
    carmen: carmenOutcome,
  });
}
