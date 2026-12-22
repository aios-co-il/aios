/**
 * AIOS × Claude stage 1: a private WhatsApp message on an org's own line, from a phone its route
 * allows and opening with the route's wake word, fires that org's own Claude routine
 * (tenant_claude_whatsapp_fire). The routine answers with claude-byo-mcp's whatsapp_reply,
 * which reaches only this chat on this line. Routes and lines come from the message's own org
 * only, so one org's message never reaches another org's Claude.
 */
import type { DbClient } from "../supabase-clients.ts";
import { phoneListed } from "../project-routes/phones.ts";
import { routeWhatsAppDirect } from "../agent-channel/whatsapp-direct.ts";
import type { DirectMessage } from "../agent-channel/whatsapp-direct-types.ts";

/** A routine route of the org, as tenant_claude_routes holds it. */
export type TenantClaudeRoute = {
  id: string;
  wake_word: string;
  allowed_phones: Array<string>;
};

/** The message for a routine route, as the webhook resolved it. */
export type TenantClaudeMessage = {
  tenantId: string;
  integrationId: string;
  senderPhone: string;
  senderName?: string | null;
  messageText: string;
  outgoing: boolean;
};

/** What happened: not for an org Claude, fired, or matched but the fire failed. */
export type TenantClaudeOutcome =
  | { matched: false }
  | { matched: true; fired: true; requestId: string }
  | { matched: true; fired: false; error: string };

const WORD_END = /^[\s,.:;!?،-]/;

/**
 * The route the message wakes and the message without its wake word, or null. The sender must
 * be one of the route's phones and the text must open with its word, whatever its case.
 */
export function matchTenantClaudeRoute(
  routes: ReadonlyArray<TenantClaudeRoute>,
  senderPhone: string,
  text: string,
): { route: TenantClaudeRoute; message: string } | null {
  const trimmed = text.trim();
  for (const route of routes) {
    const word = route.wake_word.trim();
    if (!word || !phoneListed(senderPhone, route.allowed_phones)) {
      continue;
    }
    const head = trimmed.slice(0, word.length);
    const rest = trimmed.slice(word.length);
    if (
      head.toLowerCase() === word.toLowerCase() &&
      (!rest || WORD_END.test(rest))
    ) {
      return { route, message: rest.replace(/^[\s,.:;!?،-]+/, "").trim() };
    }
  }
  return null;
}

/** Fires the org's own Claude when the message is for it. Never throws. */
export async function routeToTenantClaude(
  sb: DbClient,
  msg: TenantClaudeMessage,
): Promise<TenantClaudeOutcome> {
  if (msg.outgoing || !msg.messageText.trim()) {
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
      .select("id, wake_word, allowed_phones")
      .eq("tenant_id", msg.tenantId)
      .eq("active", true)
      .eq("delivery", "routine_fire");
    if (error) {
      throw new Error(error.message);
    }
    const hit = matchTenantClaudeRoute(
      routes ?? [],
      msg.senderPhone,
      msg.messageText,
    );
    if (!hit) {
      return { matched: false };
    }

    const { data: requestId, error: fireError } = await sb.rpc(
      "tenant_claude_whatsapp_fire",
      {
        p_route_id: hit.route.id,
        p_integration_id: msg.integrationId,
        p_chat_phone: msg.senderPhone,
        p_message: hit.message || msg.messageText.trim(),
        p_sender_name: msg.senderName ?? undefined,
      },
    );
    if (fireError || !requestId) {
      const reason = fireError?.message ?? "no request id";
      console.error(
        `[claude-byo] whatsapp fire failed for route ${hit.route.id}: ${reason}`,
      );
      return { matched: true, fired: false, error: reason };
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
  { handled: false } | { handled: true; provider: string; ack: string }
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
        ack: "❌ לא הצלחתי להעביר את ההודעה ל-Claude של הארגון. נסו שוב בעוד רגע.",
      };
}
