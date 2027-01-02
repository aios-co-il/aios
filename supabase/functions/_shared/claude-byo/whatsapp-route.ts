/**
 * AIOS × Claude stage 1: a private WhatsApp message on an org's own line, from a phone its route
 * allows and opening with the route's wake word (typed or spoken, a greeting is read past),
 * fires that org's own Claude routine (tenant_claude_whatsapp_fire). The chat's next messages
 * follow without the word, and on the routine's own line no message needs it (follow-up.ts).
 * Each fire carries what the chat just said (chat-history.ts). The routine answers with
 * claude-byo-mcp's whatsapp_reply, which reaches only this chat on this line. A routine connected
 * to one line answers only there; one connected to no line answers on every line of its org.
 * Routes and lines come from the message's own org only, so one org's message never reaches
 * another org's Claude.
 */
import type { DbClient } from "../supabase-clients.ts";
import type { InboundPicture } from "../carmen/whatsapp-picture/turn.ts";
import { routeWhatsAppDirect } from "../agent-channel/whatsapp-direct.ts";
import type { DirectMessage } from "../agent-channel/whatsapp-direct-types.ts";
import {
  type InboundMessage,
  markSeen,
  REACTION,
} from "../project-routes/inbound.ts";
import { isVoiceNoteText } from "../project-routes/match.ts";
import { withBackground } from "./chat-history.ts";
import { firedText, writtenText } from "./fired-text.ts";
import { followedRoute } from "./follow-up.ts";
import { matchTenantClaudeRoute, routesOnLine } from "./wake-word.ts";

/** The message for a routine route, as the webhook resolved it. */
export type TenantClaudeMessage = {
  tenantId: string;
  integrationId: string;
  senderPhone: string;
  senderName?: string | null;
  messageText: string;
  outgoing: boolean;
  /** The message's picture, not downloaded yet: read only when it goes to the org's Claude. */
  picture?: InboundPicture | null;
  /** The message on the line, for its 👀; null when unknown. */
  inbound?: InboundMessage | null;
};

/** What happened: not for an org Claude, fired, or matched but the fire failed. */
export type TenantClaudeOutcome =
  | { matched: false }
  | { matched: true; fired: true; requestId: string }
  /** ownerUserId: who connected the routine; the failure is told in their name. */
  | { matched: true; fired: false; error: string; ownerUserId: string | null };

/** Fires the org's own Claude when the message is for it. Never throws. */
export async function routeToTenantClaude(
  sb: DbClient,
  msg: TenantClaudeMessage,
): Promise<TenantClaudeOutcome> {
  if (msg.outgoing || !(writtenText(msg) || msg.picture)) {
    return { matched: false };
  }
  try {
    const { data: settings } = await sb
      .from("tenant_claude_settings")
      .select("claude_byo_enabled")
      .eq("tenant_id", msg.tenantId)
      .maybeSingle();
    if (!settings?.claude_byo_enabled) {
      return { matched: false };
    }
    const { data: routes, error } = await sb
      .from("tenant_claude_routes")
      .select(
        "id, wake_word, allowed_phones, link:tenant_claude_links(integration_id, user_id)",
      )
      .eq("tenant_id", msg.tenantId)
      .eq("active", true)
      .eq("delivery", "routine_fire");
    if (error) {
      throw new Error(error.message);
    }
    const onLine = routesOnLine(routes ?? [], msg.integrationId);
    const hit =
      matchTenantClaudeRoute(onLine, msg.senderPhone, msg.messageText) ??
      (await followedRoute(sb, msg, onLine));
    if (!hit) {
      return { matched: false };
    }
    if (!hit.route) {
      const error = "the chat's last request was not read";
      return { matched: true, fired: false, error, ownerUserId: hit.ackUserId };
    }
    if (msg.inbound && !msg.inbound.seen) {
      markSeen(msg.inbound);
    }

    const ownerUserId = hit.route.link?.user_id ?? null;
    const asked = await firedText(
      sb,
      { tenantId: msg.tenantId, userId: ownerUserId },
      msg,
      hit.message,
    );
    const { data: requestId, error: fireError } = await sb.rpc(
      "tenant_claude_whatsapp_fire",
      {
        p_route_id: hit.route.id,
        p_integration_id: msg.integrationId,
        p_chat_phone: msg.senderPhone,
        p_message: await withBackground(sb, msg, ownerUserId, asked),
        p_sender_name: msg.senderName ?? undefined,
      },
    );
    if (fireError || !requestId) {
      const reason = fireError?.message ?? "no request id";
      console.error(
        `[claude-byo] whatsapp fire failed for route ${hit.route.id}: ${reason}`,
      );
      return { matched: true, fired: false, error: reason, ownerUserId };
    }
    if (isVoiceNoteText(msg.messageText) && !msg.picture) {
      await markVoiceNote(sb, msg.tenantId, String(requestId));
    }
    console.log(
      `[claude-byo] whatsapp fire ${requestId} route ${hit.route.id}`,
    );
    return { matched: true, fired: true, requestId: String(requestId) };
  } catch (e) {
    console.error("[claude-byo] whatsapp routing failed:", e);
    return { matched: false };
  }
}

/** Notes that the request was spoken, so its answer is too. A failure leaves a written answer. */
async function markVoiceNote(
  sb: DbClient,
  tenantId: string,
  requestId: string,
): Promise<void> {
  const { error } = await sb
    .from("tenant_claude_requests")
    .update({ voice_note: true })
    .eq("tenant_id", tenantId)
    .eq("id", requestId);
  if (error) {
    console.error(
      `[claude-byo] voice note not marked on request ${requestId}: ${error.message}`,
    );
  }
}

/**
 * Private-chat routing (project-routes/private.ts) after the project routes: the org's own
 * Claude when its wake word and an allowed phone match, else Claude Direct's words. A matched
 * message whose fire failed is still handled, with an ack that says so, so Carmen does not
 * answer it instead.
 */
export async function routeOrgClaudeOrDirect(
  sb: DbClient,
  msg: TenantClaudeMessage & DirectMessage,
): Promise<
  | { handled: false }
  | {
      handled: true;
      provider: string;
      ack: string;
      reaction?: string;
      ackSenderUserId?: string | null;
    }
> {
  const outcome = await routeToTenantClaude(sb, msg);
  if (!outcome.matched) {
    return routeWhatsAppDirect(msg);
  }
  return outcome.fired
    ? { handled: true, provider: "tenant_claude", ack: "" }
    : {
        handled: true,
        provider: "tenant_claude_failed",
        reaction: REACTION.failed,
        ackSenderUserId: outcome.ownerUserId,
        ack: "❌ לא הצלחתי להעביר את ההודעה ל-Claude של הארגון. נסו שוב בעוד רגע.",
      };
}
