import { manusLineRole } from "../../_shared/carmen-connection-role.ts";
import { handleCarmenMessage } from "../../_shared/carmen.ts";
import { routeGroupToProject } from "../../_shared/project-routes/group.ts";
import { manusPicture } from "../inbound-message.ts";
import type { ManusEvent } from "../payload/normalize.ts";
import { ok } from "../payload/respond.ts";
import type { Contact } from "../turn/contact.ts";
import type { ManusLine } from "../turn/context.ts";
import { makeVoiceSender } from "../voice-sender.ts";
import { messageIsVoice } from "../voice/is-voice.ts";
import type { GroupTurn } from "./turn.ts";

/** Hands the group message to its bound project, or else to Carmen, and answers. */
export async function groupCarmenTurn(
  { supabase, integ, tenantId, connectionUserId, inbound }: ManusLine,
  { payload, msgContainer }: ManusEvent,
  contact: Contact,
  turn: GroupTurn,
): Promise<Response> {
  const {
    groupChatId,
    groupTenantId,
    messageText,
    senderName,
    resolvedGroupMsg,
  } = turn;
  let carmenOutcome: string | null = null;

  // A group bound to a Claude project sends every message there, without Carmen (aios#1624).
  if (
    !contact.isOutgoingFromPhone &&
    (await routeGroupToProject(supabase, {
      tenantId: groupTenantId,
      integrationId: integ.id,
      connectionUserId,
      groupChatId,
      authorPhone: turn.authorPhone || null,
      senderName,
      messageText,
      inbound,
    }))
  ) {
    return ok({ received: true, group: true, project: true });
  }

  try {
    const result = await handleCarmenMessage({
      supabase,
      tenantId: groupTenantId,
      integrationId: integ.id,
      connectionUserId,
      chatId: groupChatId,
      phoneNumber: turn.authorPhone || "",
      senderName,
      messageText,
      isIncoming: !contact.isOutgoingFromPhone,
      isManualOutgoing: contact.isOutgoingFromPhone,
      isGroup: true,
      sourceChannel: "own_instance",
      connectionRole: manusLineRole(integ.settings),
      isVoiceMessage: messageIsVoice(payload, msgContainer, resolvedGroupMsg),
      // Read only if the turn reaches Carmen's brain, with this line's key (AIO-683).
      picture: manusPicture(payload, msgContainer, integ.api_key),
      // From this line, even when the group routes to another tenant.
      sendVoice: makeVoiceSender(supabase, {
        tenantId,
        integrationId: integ.id,
      }),
    });
    if (result.handled) {
      carmenOutcome = result.outcome;
    }
    console.log("[carmen-group]", {
      groupChatId,
      authorPhone: turn.authorPhone,
      isOutgoingFromPhone: contact.isOutgoingFromPhone,
      handled: result.handled,
      outcome: "outcome" in result ? result.outcome : undefined,
      reason: "reason" in result ? result.reason : undefined,
      body: String(messageText).slice(0, 60),
    });
  } catch (err) {
    console.error("manus-wa Carmen group handler error:", err);
  }

  return ok({ received: true, group: true, carmen: carmenOutcome });
}
