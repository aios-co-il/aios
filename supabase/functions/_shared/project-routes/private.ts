/**
 * A private WhatsApp chat on Carmen's line (aios#1624): a message from a phone listed on one of
 * the org's project routes that opens with that route's word ("CTO …", "מיני מי PA …") goes
 * straight to the project. Carmen does not wake and no Carmen session opens; the answer comes
 * back to the same chat, and so does a reply that quotes a project's answer. The chat's next
 * messages follow the project until they name Carmen or 30 quiet minutes pass (focus.ts). A
 * listed phone's message gets 👀 at once and ✅ or ❌ when it lands (inbound.ts). Any other
 * message goes on to Claude Direct's words, then to Carmen.
 */
import type { DbClient } from "../supabase-clients.ts";
import { routeWhatsAppDirect } from "../agent-channel/whatsapp-direct.ts";
import { carmenTakesOver, handOffOutcome } from "./hand-off.ts";
import { grokTakesOver } from "./grok-fallback.ts";
import { engineCommand, sendToEngine } from "./engine.ts";
import { chatTarget } from "./focus.ts";
import { whatsAppChatKey } from "./focus-store.ts";
import { isVoiceNoteText } from "./match.ts";
import { phoneListed } from "./phones.ts";
import { routesListing } from "./route.ts";
import {
  handOffEmoji,
  type InboundMessage,
  markSeen,
  REACTION,
  settleReaction,
} from "./inbound.ts";
import { sharePicture } from "./files.ts";
import { postManusWaSend, senderAccepted } from "../whatsapp/manus-send.ts";
import type { InboundPicture } from "../carmen/whatsapp-picture/turn.ts";
import { shouldSkipPrivateSelfEcho } from "./private-self-echo.ts";
import { isVoiceTranscriptionFailure } from "../wa-voice-resolve.ts";
import { routeToTenantClaude } from "../claude-byo/whatsapp-route.ts";

/** One private message, as the WhatsApp webhook resolved it. */
export type PrivateMessage = {
  tenantId: string;
  integrationId: string;
  connectionUserId: string | null;
  senderPhone: string;
  messageText: string;
  /** The line's own phone; null when unknown. */
  linePhone: string | null;
  /** Sent from the line's phone. senderPhone is then the recipient, so only a chat with itself counts. */
  outgoing: boolean;
  /** Carmen answers on this line (carmen_role not "none"): required for the owner's default. */
  carmenLine: boolean;
  /** The message's picture, not downloaded yet: read only when it goes to a project. */
  picture?: InboundPicture | null;
  /** The message on the line, to react to and read its quote; null when unknown. */
  inbound?: InboundMessage | null;
};

/** What the webhook does with the message: nothing, or send the ack and stop. */
type PrivateRouting =
  { handled: false } | { handled: true; provider: string; ack: string };

/**
 * Routes the message to a project or a direct channel; unhandled goes on to Carmen. Never
 * rejects: a failure on the way is logged and leaves the message to Carmen.
 */
export async function routePrivateMessage(
  sb: DbClient,
  message: PrivateMessage,
): Promise<PrivateRouting> {
  try {
    if (await shouldSkipPrivateSelfEcho(sb, message)) {
      return { handled: true, provider: "self_echo", ack: "" };
    }
    const project = await routePrivateToProject(sb, message);
    const routed = project.handled
      ? project
      : ((await routeToOrgClaude(sb, message)) ??
        (await routeWhatsAppDirect(message)));
    if (routed.handled && !project.handled) {
      const failed = routed.provider === "tenant_claude_failed";
      await settleReaction(
        message.inbound,
        failed ? REACTION.failed : REACTION.done,
      );
    }
    if (routed.handled && routed.ack) {
      await sendAck(message, routed.ack);
    }
    return routed;
  } catch (error) {
    console.error("[project-routes] private routing failed:", error);
    return { handled: false };
  }
}

/** The org's own Claude (AIOS × Claude), when its wake word and an allowed phone match. */
async function routeToOrgClaude(
  sb: DbClient,
  message: PrivateMessage,
): Promise<PrivateRouting | null> {
  const outcome = await routeToTenantClaude(sb, message);
  if (!outcome.matched) {
    return null;
  }
  return outcome.fired
    ? { handled: true, provider: "tenant_claude", ack: "" }
    : {
        handled: true,
        provider: "tenant_claude_failed",
        ack: "❌ לא הצלחתי להעביר את ההודעה ל-Claude של הארגון. נסו שוב בעוד רגע.",
      };
}

/** Sends the ack to the chat; a failed send is logged, the hand-off already happened. */
async function sendAck(message: PrivateMessage, ack: string): Promise<void> {
  // To the route's own listed phone, never a client: kept off client cards.
  const outcome = await postManusWaSend("staff_alert", {
    integrationId: message.integrationId,
    tenantId: message.tenantId,
    phoneNumber: message.senderPhone,
    senderUserId: message.connectionUserId,
    message: ack,
  });
  if (!senderAccepted(outcome)) {
    console.error(
      `[project-routes] private ack failed: ${outcome.httpStatus ?? "-"} ${outcome.error ?? ""}`,
    );
  }
}

/** Hands the message to the project its word names, when its sender is listed there. */
export async function routePrivateToProject(
  sb: DbClient,
  message: PrivateMessage,
): Promise<PrivateRouting> {
  const toItself = phoneListed(message.senderPhone, [message.linePhone ?? ""]);
  // Failed voice notes ("[הודעת קול · …]") fall through to Carmen's resend prompt.
  const failedVoice = isVoiceTranscriptionFailure(message.messageText);
  if ((message.outgoing && !toItself) || failedVoice) {
    return { handled: false };
  }
  const routes = await routesListing(sb, message.tenantId, message.senderPhone);
  if (routes.length === 0) {
    return { handled: false };
  }
  // Never on the line's own messages: a reaction names the message as someone else's.
  const inbound = message.outgoing ? null : (message.inbound ?? null);
  if (inbound) {
    markSeen(inbound);
  }
  const command = await engineCommand(sb, message, routes, inbound);
  if (command) {
    return command;
  }
  const trigger = await chatTarget(sb, {
    tenantId: message.tenantId,
    chatKey: whatsAppChatKey(message.senderPhone),
    message: message.messageText,
    routes,
    quotedBody: inbound?.quotedBody ?? null,
    allowEmpty: Boolean(message.picture),
    useDefault: message.carmenLine && !message.outgoing,
  });
  if (!trigger) {
    return { handled: false };
  }
  const engine = await sendToEngine(sb, message, trigger, inbound);
  if (engine) {
    return engine;
  }
  const outcome = await handOffOutcome(sb, {
    route: trigger.route,
    content: trigger.content,
    tenantId: message.tenantId,
    userId: trigger.route.owner_user_id,
    agentId: null,
    callerName: null,
    appConversationId: null,
    replyWhatsapp: {
      surface: "whatsapp",
      tenant_id: message.tenantId,
      automation_id: null,
      connection_user_id: message.connectionUserId,
      chat_id: `${message.senderPhone}@c.us`,
      phone_number: message.senderPhone,
      is_group: false,
    },
    voiceNote: isVoiceNoteText(message.messageText),
    files: await sharePicture(sb, message.tenantId, message.picture),
    park: !trigger.byDefault,
  });
  if (carmenTakesOver(trigger, outcome)) {
    return { handled: false };
  }
  const grok = await grokTakesOver(
    { ...message, hasPicture: Boolean(message.picture) },
    trigger.route,
    trigger.content,
    outcome,
  );
  if (grok) {
    await settleReaction(inbound, REACTION.done);
    return { handled: true, provider: "grok", ack: grok };
  }
  const reacted = await settleReaction(inbound, handOffEmoji(outcome.status));
  // ✅ on the message says it all; a failure is always told in words too.
  const ack = reacted && outcome.status === "sent" ? "" : outcome.reply;
  return { handled: true, provider: "project", ack };
}
