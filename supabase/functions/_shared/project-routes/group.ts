/**
 * A WhatsApp group that Claude answers instead of Carmen (aios#1624), through the org's group
 * connection (group-connection.ts) or, for a group bound before it existed, through the project
 * session that lists it in carmen_project_routes.allowed_groups. Every message a person writes
 * there goes to that one place, and the answers return to the group.
 */
import type { DbClient } from "../supabase-clients.ts";
import { handOffOutcome, type HandOffOutcome } from "./hand-off.ts";
import { isVoiceNoteText } from "./match.ts";
import { resolveGroupSender, senderLabel } from "./group-sender.ts";
import { fingerprintText, isRepeatGroupTurn } from "../group-repeat/claim.ts";
import { groupReplyTarget } from "./group-reply.ts";
import { markGroupSeen, settleGroupMessage } from "./group-ack.ts";
import type { InboundMessage } from "./inbound.ts";
import { fireGroupConnection, groupSignature } from "./group-connection.ts";
import {
  type GroupDestination,
  groupDestination,
  nameOf,
} from "./group-destination.ts";

/** One group message, as the WhatsApp webhook resolved it. */
export type GroupMessage = {
  tenantId: string;
  /** The WhatsApp line the message arrived on, whose Carmen automation sends the answers. */
  integrationId: string | null;
  connectionUserId: string | null;
  groupChatId: string;
  authorPhone: string | null;
  senderName: string | null;
  messageText: string;
  /** The message's own handle: 👀 when it arrives, then ✅/❌ once the project has it. */
  inbound?: InboundMessage | null;
};

/**
 * Sends the message to the connection or project that answers its group. True when one does, so
 * Carmen stays out of the turn; false when none does, or the lookup failed.
 */
export async function routeGroupToProject(
  sb: DbClient,
  message: GroupMessage,
): Promise<boolean> {
  const text = message.messageText.trim();
  if (!text) {
    return false;
  }
  const destination = await groupDestination(sb, message);
  if (!destination) {
    return false;
  }
  const repeat = await isRepeatGroupTurn(sb, "carmen_project_group", {
    tenantId: message.tenantId,
    parts: [
      message.groupChatId,
      message.authorPhone || message.senderName || "unknown",
      fingerprintText(text),
    ],
  });
  if (repeat) {
    return true;
  }
  markGroupSeen(message.inbound);
  try {
    await forward(sb, destination, message, text);
  } catch (error) {
    console.error(
      `[project-routes] group message to ${nameOf(destination)} failed:`,
      error instanceof Error ? error.message : String(error),
    );
  }
  return true;
}

/**
 * Hands the message over with the group as the answer's chat, then settles its reaction or
 * receipt.
 */
async function forward(
  sb: DbClient,
  destination: GroupDestination,
  message: GroupMessage,
  text: string,
): Promise<void> {
  const sender = await resolveGroupSender(sb, {
    tenantId: message.tenantId,
    authorPhone: message.authorPhone,
    senderName: message.senderName,
    ownerPhones:
      destination === "connection" ? [] : (destination.allowed_phones ?? []),
  });
  const who = senderLabel(sender);
  const replyWhatsapp = await groupReplyTarget(
    sb,
    message,
    sender.phone ?? (message.authorPhone || null),
  );
  const content = `${who}: ${text}`;
  console.log(
    `[project-routes] group ${message.groupChatId} → ${nameOf(destination)}`,
  );

  let outcome: HandOffOutcome;
  if (destination === "connection") {
    outcome = await fireGroupConnection(sb, replyWhatsapp, content);
  } else {
    // The way a private chat does it (hand-off.ts).
    outcome = await handOffOutcome(sb, {
      route: destination,
      content,
      tenantId: message.tenantId,
      userId: destination.owner_user_id,
      agentId: null,
      callerName: who,
      groupSenderRole: sender.role,
      appConversationId: null,
      replyWhatsapp,
      voiceNote: isVoiceNoteText(text),
    });
  }
  const signature =
    destination === "connection"
      ? await groupSignature(sb, message.tenantId)
      : destination;
  await settleGroupMessage(
    sb,
    signature,
    replyWhatsapp,
    message.inbound,
    outcome,
  );
}
