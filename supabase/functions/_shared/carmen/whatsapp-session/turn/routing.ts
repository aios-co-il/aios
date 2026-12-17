import { originChatsMatch } from "../../../carmen-session-identity.ts";
import type { CarmenSessionRow } from "../contracts.ts";
import { sendCarmenReplyViaActionStep } from "../reply-send.ts";
import type { GroupFacts, RoutedTurn, ScopedTurn } from "./contracts.ts";

/**
 * Outbound routing: the automation's configured action step (send_manus_message /
 * send_green_api_message), so the reply goes through the module the user picked and
 * through the client send guard, regardless of which webhook received the inbound
 * message. There is no direct-to-provider fallback (AIO-349): a refused or failed
 * send stays unsent, because the fallback skipped the guard.
 */
export function routeTurn(
  turn: ScopedTurn,
  group: GroupFacts,
  activeSession: CarmenSessionRow | null,
): RoutedTurn {
  const { ctx, chatId } = turn;
  const routingAutomationId =
    activeSession?.automation_id || turn.automation?.id || null;
  return {
    ...turn,
    ...group,
    routingAutomationId,
    routedSend: (toChatId, message) =>
      routedSend(turn, routingAutomationId, toChatId, message),
    // Built once and passed to runCarmenAI so any subagent that Carmen spawns
    // during this turn can push its final result back into THIS WhatsApp chat
    // (without it, "I'm working in the background" turns into a dead end).
    waNotify: {
      surface: "whatsapp",
      tenant_id: ctx.tenantId,
      automation_id: routingAutomationId,
      connection_user_id: ctx.connectionUserId,
      chat_id: chatId,
      phone_number: ctx.phoneNumber || null,
      is_group: ctx.isGroup,
    },
  };
}

/** Sends one reply to this turn's own chat through the automation's send step. */
async function routedSend(
  turn: ScopedTurn,
  routingAutomationId: string | null,
  toChatId: string,
  message: string,
): Promise<boolean> {
  const { ctx, supabase, chatId } = turn;
  const { tenantId, connectionUserId, phoneNumber, isGroup } = ctx;
  if (!originChatsMatch(toChatId, chatId)) {
    console.error(
      "[carmen] refusing to send to a different chat than this turn",
      {
        originating: chatId,
        attempted: toChatId,
      },
    );
    return false;
  }
  let sent = false;
  // Prefer the destination chat's phone so private replies never fan out to a
  // stale/hardcoded operator number (Ana DM must stay in Ana's thread).
  const replyPhone = isGroup
    ? phoneNumber
    : (toChatId || "").split("@")[0].replace(/\D/g, "") || phoneNumber;
  if (routingAutomationId) {
    sent = await sendCarmenReplyViaActionStep({
      supabase,
      automationId: routingAutomationId,
      tenantId,
      connectionUserId,
      chatId: toChatId,
      phoneNumber: replyPhone,
      isGroup,
      message,
      // The author of this turn: staff asking in this chat is the only
      // proof that lets Carmen's reply reach a client-side chat.
      sendRef: phoneNumber || null,
      waTraceId: ctx.waTraceId ?? null,
    });
  }
  if (!sent) {
    console.error("[carmen] reply not sent: no guarded route delivered it", {
      tenantId,
      chatId: toChatId,
      automationId: routingAutomationId,
    });
  }
  // Voice-in → voice-out: when the user spoke, Carmen also answers in a
  // voice note (fire-and-forget; the text reply above is the reliable path).
  if (sent && ctx.isVoiceMessage && ctx.sendVoice) {
    ctx
      .sendVoice(toChatId, message)
      .catch((e: unknown) =>
        console.error("[carmen] voice reply failed (text was sent)", String(e)),
      );
  }
  return sent;
}
