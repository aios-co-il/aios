// Carmen answers on this line by its role (settings.carmen_role,
// carmen-connection-role.ts):
//  - primary: full Carmen (default when the tenant has no active Manus);
//  - secondary: default when Manus is Carmen's phone; Carmen only wakes for a
//    trigger-word message through an automation pinned to THIS connection, so
//    Manus and Green never both answer one chat;
//  - none: never.
// A failed Manus lookup makes the line secondary (fail closed).
import {
  resolveCarmenConnectionRole,
  type CarmenConnectionRole,
} from "../../_shared/carmen-connection-role.ts";
import { handleCarmenMessage } from "../../_shared/carmen.ts";
import { greenApiPicture } from "../inbound-picture.ts";
import type { InboundMessage } from "../message/inbound-message.ts";
import type { WebhookCall } from "../request/webhook-call.ts";
import { isKnownBotGroupMessage } from "./bot-sender.ts";

/** Carmen's outcome when she handled the message, else null. */
export async function runCarmenTurn(
  call: WebhookCall,
  message: InboundMessage,
): Promise<string | null> {
  const { carmenRole, carmenRoleGuessed } = await lineCarmenRole(call);
  const fromBot = await isKnownBotGroupMessage(call, message);
  if (!(call.isIncoming || call.isManualOutgoing) || fromBot) {
    return null;
  }
  if (carmenRole === "none") {
    return null;
  }

  try {
    const result = await handleCarmenMessage({
      supabase: call.supabaseClient,
      tenantId: call.tenantId,
      integrationId: call.integration.id,
      connectionUserId: call.connectionUserId,
      // integration.user_id is the line's owner; a guessed role may be the
      // main line's, which never follows a user's stored brain (AIO-654).
      followOwnerBrain: !carmenRoleGuessed,
      ...carmenChat(call, message),
      sourcePhoneNumber: message.sourcePhoneNumber,
      senderName: message.senderData.senderName || null,
      messageText: message.messageText,
      isIncoming: call.isIncoming,
      isManualOutgoing: call.isManualOutgoing,
      isGroup: message.isGroup,
      // Operator mirror: this channel sees ALL the operator's personal groups,
      // so open-member-groups mode must never activate here.
      sourceChannel: "operator_mirror",
      connectionRole: carmenRole,
      // Read only if the turn reaches Carmen's brain (AIO-683).
      picture: greenApiPicture(message.messageData, call.instanceId),
    });
    return result.handled ? result.outcome : null;
  } catch (err) {
    console.error("green-api Carmen handler error:", err);
    return null;
  }
}

/** The line's Carmen role, and whether it was guessed after a failed lookup. */
async function lineCarmenRole(
  call: WebhookCall,
): Promise<{ carmenRole: CarmenConnectionRole; carmenRoleGuessed: boolean }> {
  const { supabaseClient, tenantId, integration } = call;
  try {
    const { data: manusOwner, error: manusErr } = await supabaseClient
      .from("tenant_integrations")
      .select("id")
      .eq("tenant_id", tenantId)
      .eq("integration_type", "manus_wa")
      .eq("is_active", true)
      .limit(1)
      .maybeSingle();
    if (manusErr) {
      throw manusErr;
    }
    const carmenRole = resolveCarmenConnectionRole(integration, {
      tenantHasActiveManus: Boolean(manusOwner?.id),
    });
    return { carmenRole, carmenRoleGuessed: false };
  } catch (err) {
    console.error(
      "[green-api] manus_wa ownership check failed — Carmen in secondary mode:",
      err,
    );
    const settings = integration?.settings;
    const explicitNone =
      typeof settings === "object" &&
      settings !== null &&
      "carmen_role" in settings &&
      settings.carmen_role === "none";
    return {
      carmenRole: explicitNone ? "none" : "secondary",
      carmenRoleGuessed: true,
    };
  }
}

/**
 * The chat and phone Carmen sees. A manual outgoing message inside a group is
 * still a GROUP turn: the group chat id for scope and history, the real
 * participant phone for identity. Turning chatId into a private chat made an
 * authenticated owner look like an unknown group participant.
 */
function carmenChat(
  call: WebhookCall,
  message: InboundMessage,
): { chatId: string; phoneNumber: string } {
  const { isGroup, sourcePhoneNumber, phoneNumber, senderData } = message;
  const fromOwnPhone = call.isManualOutgoing && sourcePhoneNumber;
  if (isGroup) {
    return {
      chatId: senderData.chatId,
      phoneNumber: sourcePhoneNumber || phoneNumber,
    };
  }
  return fromOwnPhone
    ? { chatId: `${sourcePhoneNumber}@c.us`, phoneNumber: sourcePhoneNumber }
    : { chatId: senderData.chatId, phoneNumber };
}
