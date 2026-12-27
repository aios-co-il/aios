/**
 * Closes a take-over Grok accepted: once its answer is in the conversation nothing is said, and
 * after GROK_ANSWER_MS without one the chat is told, once, so the message never ends in silence.
 */
import type { DbClient } from "../_shared/supabase-clients.ts";
import type { CarmenWaNotify } from "../_shared/carmen-session-identity.ts";
import { sendWhatsAppAnswer } from "../_shared/project-routes/whatsapp.ts";
import { OLDEST_MS, PER_RUN } from "./claim.ts";
import {
  type TakeOverSends,
  type Watch,
  excerptOf,
  loadRoute,
} from "./takeover.ts";

/** How long Grok has to answer a message it took. */
export const GROK_ANSWER_MS = 10 * 60_000;

/** A taken-over request whose answer was not checked yet; its watch is still set. */
type HandedOver = {
  id: string;
  tenant_id: string;
  route_id: string;
  fallback_at: string | null;
  reply_whatsapp: unknown;
  watch: unknown;
};

/** Checks the overdue take-overs; returns how many chats were told that Grok is silent. */
export async function reportGrokSilence(
  sb: DbClient,
  now: number,
  tell: TakeOverSends["tell"] = sendWhatsAppAnswer,
): Promise<number> {
  let told = 0;
  for (const request of await overdueHandOvers(sb, now)) {
    try {
      told += (await closeHandOver(sb, request, tell)) ? 1 : 0;
    } catch (error) {
      console.error(
        "[project-reply-watchdog] Grok answer check failed",
        request.id,
        error instanceof Error ? error.message : String(error),
      );
    }
  }
  return told;
}

/** The line the chat gets when Grok took the message and did not answer. */
export function grokSilentLine(label: string, text: string): string {
  return [
    `אין עדיין תשובה מ-${label}, וגם לא מגרוק. כדאי לשלוח את ההודעה שוב.`,
    `ההודעה: "${excerptOf(text)}"`,
  ].join("\n");
}

/** Take-overs older than GROK_ANSWER_MS that still keep their text and got no project answer. */
async function overdueHandOvers(
  sb: DbClient,
  now: number,
): Promise<Array<HandedOver>> {
  const { data, error } = await sb
    .from("carmen_project_requests")
    .select("id, tenant_id, route_id, fallback_at, reply_whatsapp, watch")
    .eq("kind", "chat")
    .is("last_reply_at", null)
    .not("watch", "is", null)
    .lt("fallback_at", new Date(now - GROK_ANSWER_MS).toISOString())
    .gt("fallback_at", new Date(now - OLDEST_MS).toISOString())
    .order("fallback_at")
    .limit(PER_RUN);
  if (error) {
    throw new Error(`Grok take-overs lookup: ${error.message}`);
  }
  return data ?? [];
}

/** Ends the watch on one take-over; true when its chat was told that Grok is silent. */
async function closeHandOver(
  sb: DbClient,
  request: HandedOver,
  tell: TakeOverSends["tell"],
): Promise<boolean> {
  // Every read comes before the claim, so a failed one is tried again on the next run.
  const answered = await grokAnswered(sb, request);
  const route = await loadRoute(sb, request);
  if (!(await claimWatch(sb, request)) || answered) {
    return false;
  }
  const watch = request.watch as Watch | null;
  const target = request.reply_whatsapp as CarmenWaNotify | null;
  if (!watch?.text || !target?.phone_number || !route) {
    console.warn("[project-reply-watchdog] Grok silent, no chat", request.id);
    return false;
  }
  // Not repeated when it fails: a send reported as failed may still have arrived.
  const sent = await tell(sb, target, grokSilentLine(route.label, watch.text));
  if (!sent) {
    throw new Error("the chat was not told that Grok is silent");
  }
  console.log("[project-reply-watchdog] Grok silent, chat told", request.id);
  return true;
}

/**
 * True when an answer came to the route's Grok conversation after the take-over. Grok's answers
 * do not name the message they answer, so one answer closes every message it had by then.
 */
async function grokAnswered(
  sb: DbClient,
  request: HandedOver,
): Promise<boolean> {
  if (!request.fallback_at) {
    return false;
  }
  const { data: sessions, error } = await sb
    .from("agent_channel_sessions")
    .select("conversation_id")
    .eq("tenant_id", request.tenant_id)
    .eq("provider", "grok")
    // Written by whatsapp-direct-session.ts for a message a project route sent.
    .eq("metadata->whatsapp_agent->>project_route_id", request.route_id);
  if (error) {
    throw new Error(`Grok session lookup: ${error.message}`);
  }
  const conversationIds = (sessions ?? []).map((row) => row.conversation_id);
  if (conversationIds.length === 0) {
    return false;
  }

  const { count, error: answerError } = await sb
    .from("ai_conversation_messages")
    .select("id", { count: "exact", head: true })
    .eq("tenant_id", request.tenant_id)
    .in("conversation_id", conversationIds)
    .eq("role", "assistant")
    .eq("event_type", "message")
    .gt("created_at", request.fallback_at);
  if (answerError) {
    throw new Error(`Grok answer lookup: ${answerError.message}`);
  }
  return (count ?? 0) > 0;
}

/** Clears the watch as a lease: false when another run, or a project answer, came first. */
async function claimWatch(sb: DbClient, request: HandedOver): Promise<boolean> {
  const { data, error } = await sb
    .from("carmen_project_requests")
    .update({ watch: null })
    .eq("tenant_id", request.tenant_id)
    .eq("id", request.id)
    .is("last_reply_at", null)
    .not("watch", "is", null)
    .select("id")
    .maybeSingle();
  if (error) {
    throw new Error(`Grok take-over claim: ${error.message}`);
  }
  return data !== null;
}
