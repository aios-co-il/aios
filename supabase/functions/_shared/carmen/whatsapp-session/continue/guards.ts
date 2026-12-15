import {
  lastAssistantReply,
  type SessionTurn,
} from "../../../carmen-session-history.ts";
import type { CarmenHandleResult, CarmenSessionRow } from "../contracts.ts";
import { looksLikeMetaInstruction } from "../history-filter.ts";
import { isShortAck, messageRequestsEnd } from "../session-end.ts";
import type { RoutedTurn } from "../turn/contracts.ts";
import { touchSession } from "../turn/session-touch.ts";

const ACTIVE: CarmenHandleResult = { handled: true, outcome: "active" };

/** Ends, or silently keeps warm, a session whose turn needs no answer; null when it does. */
export async function settleWithoutReply(
  turn: RoutedTurn,
  session: CarmenSessionRow,
  history: Array<SessionTurn>,
): Promise<CarmenHandleResult | null> {
  const { ctx, supabase, chatId, cfg } = turn;
  const { messageText } = ctx;
  const configuredEnd = session.end_keyword || cfg.end_keyword || "סיימנו כרמן";
  if (messageRequestsEnd(messageText, configuredEnd)) {
    await supabase
      .from("carmen_whatsapp_sessions")
      .update({ status: "ended", ended_at: new Date().toISOString() })
      .eq("id", session.id);
    await turn.routedSend(chatId, "סבבה, סיימנו 🙏");
    return { handled: true, outcome: "ended" };
  }

  // Short acknowledgement ("תודה" / "מעולה" / "ok") — don't reply, just keep session warm.
  // Prevents Carmen→thanks→Carmen ping-pong loops.
  if (isShortAck(messageText)) {
    console.log("[carmen] Dropping short ack to avoid loop", {
      session: session.id,
      body: messageText,
    });
    await touchSession(supabase, session.id);
    return ACTIVE;
  }

  // Meta-instruction noise pasted into chat — acknowledge silently, never echo back.
  if (looksLikeMetaInstruction(messageText)) {
    console.log("[carmen] Dropping meta-instruction message", {
      session: session.id,
    });
    await touchSession(supabase, session.id);
    return ACTIVE;
  }

  if (isEchoOfLastReply(session, history, messageText)) {
    await touchSession(supabase, session.id);
    return ACTIVE;
  }

  if (await isMirrorOfRecentSend(turn, session)) {
    await touchSession(supabase, session.id);
    return ACTIVE;
  }
  return null;
}

/**
 * 🔁 ECHO/LOOP GUARD: if the incoming text matches Carmen's own last assistant reply
 * (verbatim or as prefix), it's almost certainly a self-echo (provider mirrored our
 * send back as inbound). Ignore it to prevent an infinite reply loop.
 * No minimum length — short replies like "כן." mirror back too and were the main
 * source of "כן/כאן/כן/כאן" loops. We only require an exact equality OR strict
 * prefix match (not just any substring) so legitimate replies starting with the
 * same word still get through.
 */
function isEchoOfLastReply(
  session: CarmenSessionRow,
  history: Array<SessionTurn>,
  messageText: string,
): boolean {
  const lastReply = lastAssistantReply(history, Date.now());
  if (!lastReply) {
    return false;
  }
  const a = lastReply.text;
  const b = String(messageText || "").trim();
  const ageMs = lastReply.ageMs;
  // Within a 90-second window after Carmen's reply, drop any inbound that
  // equals or strictly starts-with the assistant text — this is the provider
  // mirror echo. After 90s, only equality counts (so legitimate repeats are
  // still treated as new turns).
  const isExact = a === b;
  const isMirror = ageMs <= 90_000 && (a.startsWith(b) || b.startsWith(a));
  if (!isExact && !isMirror) {
    return false;
  }
  console.log(
    "[carmen] Dropping echoed assistant reply for session",
    session.id,
    { ageMs, len: b.length },
  );
  return true;
}

/**
 * Mirror guard: if the same body was sent by our API in the last 60s, this
 * event (whether reported as manual-outgoing on the sender's instance OR as
 * incoming on the recipient's instance) is the provider mirroring our send.
 * Drop it. Inbound symmetry is essential when the operator runs a parallel
 * Green API integration that receives Carmen's Manus replies as inbound.
 */
async function isMirrorOfRecentSend(
  turn: RoutedTurn,
  session: CarmenSessionRow,
): Promise<boolean> {
  const { ctx, supabase } = turn;
  const { tenantId, messageText, isManualOutgoing, isIncoming } = ctx;
  if (!((isManualOutgoing || isIncoming) && messageText)) {
    return false;
  }
  const since = new Date(Date.now() - 60_000).toISOString();
  const { data: recentApiSends } = await supabase
    .from("chat_messages")
    .select("id, sent_by_user_id, raw_provider_data")
    .eq("tenant_id", tenantId)
    .eq("direction", "outbound")
    .eq("message_text", messageText)
    .not("sent_by_user_id", "is", null)
    .gte("created_at", since)
    .limit(3);
  if (!Array.isArray(recentApiSends) || recentApiSends.length === 0) {
    return false;
  }
  console.log("[carmen] Dropping mirror of recent API send", {
    session: session.id,
    len: messageText.length,
    isManualOutgoing,
    isIncoming,
  });
  return true;
}
