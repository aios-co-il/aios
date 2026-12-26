/**
 * A private chat stays with the org's own Claude after a message woke it (AIOS × Claude stage 1),
 * as it does with a Claude project (project-routes/focus.ts): the next messages go there without
 * the wake word until the person names Carmen or 30 quiet minutes pass. The chat's last request
 * holds it, so there is no other state. On the line a routine is connected to, its people never
 * need the word: the whole chat is with that Claude, and only a message naming Carmen is hers.
 */
import { parseWhatsAppDirectCommand } from "../agent-channel/whatsapp-direct-logic.ts";
import { FOCUS_MINUTES } from "../project-routes/focus.ts";
import { addressesCarmen } from "../project-routes/match.ts";
import { phoneListed } from "../project-routes/phones.ts";
import { staysWithCarmen } from "../project-routes/private-stays-with-carmen.ts";
import type { DbClient } from "../supabase-clients.ts";
import { writtenText } from "./fired-text.ts";
import type { TenantClaudeRoute } from "./wake-word.ts";
import type { TenantClaudeMessage } from "./whatsapp-route.ts";

/** A request may be answered this long after it opened (tenant_claude_requests.expires_at). */
const REQUEST_LIFE_MS = 2 * 60 * 60 * 1000;

/**
 * A line of several Claudes whose last request could not be read: whose chat it is must not be
 * guessed. The person is told to try again, in the name of one of the line's members.
 */
type Undecided = { route: null; ackUserId: string | null };

/** The route the chat is with, by its line or its last request, and the whole message, or null when it is Carmen's. */
export async function followedRoute(
  sb: DbClient,
  msg: TenantClaudeMessage,
  routes: ReadonlyArray<TenantClaudeRoute>,
): Promise<{ route: TenantClaudeRoute; message: string } | Undecided | null> {
  const mine = routes.filter((route) =>
    phoneListed(msg.senderPhone, route.allowed_phones),
  );
  if (mine.length === 0) {
    return null;
  }
  if (addressesCarmen(msg.messageText)) {
    await endFollowUp(sb, msg);
    return null;
  }
  if (
    staysWithCarmen(msg.messageText) ||
    parseWhatsAppDirectCommand(msg.messageText)
  ) {
    return null;
  }

  // Two people may each connect their Claude to one line: the chat stays with the one it used last.
  const own = mine.filter(
    (candidate) => candidate.link?.integration_id === msg.integrationId,
  );
  const last =
    own.length === 1
      ? null
      : await lastRequest(sb, msg).catch((error) => {
          if (own.length === 0) {
            throw error;
          }
          console.error("[claude-byo] last request not read:", error);
          return "unread" as const;
        });
  if (last === "unread") {
    return { route: null, ackUserId: own[0].link?.user_id ?? null };
  }
  const route =
    mine.find((candidate) => candidate.id === last?.route_id) ?? own[0];
  return route ? { route, message: writtenText(msg) } : null;
}

/** The chat's last request, when it or its answer is under 30 minutes old and Carmen was not named since. */
async function lastRequest(
  sb: DbClient,
  msg: TenantClaudeMessage,
): Promise<{ route_id: string } | null> {
  const { data, error } = await sb
    .from("tenant_claude_requests")
    .select("route_id, created_at, replied_at, follow_up_ended_at")
    .eq("tenant_id", msg.tenantId)
    .eq("integration_id", msg.integrationId)
    .eq("chat_phone", msg.senderPhone.replace(/\D/g, ""))
    .gte("created_at", new Date(Date.now() - REQUEST_LIFE_MS).toISOString())
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) {
    throw new Error(`last request: ${error.message}`);
  }
  if (!data || data.follow_up_ended_at) {
    return null;
  }
  const quietSince = Date.parse(data.replied_at ?? data.created_at);
  return Date.now() - quietSince <= FOCUS_MINUTES * 60_000 ? data : null;
}

/** Returns the chat to Carmen; answers already on their way still arrive. */
async function endFollowUp(
  sb: DbClient,
  msg: TenantClaudeMessage,
): Promise<void> {
  const { error } = await sb
    .from("tenant_claude_requests")
    .update({ follow_up_ended_at: new Date().toISOString() })
    .eq("tenant_id", msg.tenantId)
    .eq("integration_id", msg.integrationId)
    .eq("chat_phone", msg.senderPhone.replace(/\D/g, ""))
    .is("follow_up_ended_at", null);
  if (error) {
    throw new Error(`follow-up not ended: ${error.message}`);
  }
}
