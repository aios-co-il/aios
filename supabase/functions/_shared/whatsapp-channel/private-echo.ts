/**
 * Private self-chat echo guard: Manus mirrors our outbound agent replies on the owner's line
 * back as fromMe events; they must not re-trigger project or direct routing (QA F1).
 */
import type { DbClient } from "../supabase-clients.ts";
import { keepMirroredMessage } from "./echo-keep.ts";

/** How far back an outbound to the same phone still explains a matching mirror. */
export const PRIVATE_ECHO_WINDOW_MS = 2 * 60 * 1000;

const ECHO_PROVIDERS = ["manus_wa", "green_api"];

export type PrivateEchoCheck = {
  tenantId: string;
  senderPhone: string;
  messageText: string;
  now: Date;
};

/** Agent replies use "{hebrew label}:\\n" — owner's triggers are usually one line. */
export function isDefensiveFormattedAgentReply(messageText: string): boolean {
  return /^[\u0590-\u05FF][^\n:]{0,48}:\n[^\s]/u.test(messageText.trim());
}

/** Whether this mirror matches a recent outbound we sent (tenant-scoped). */
export async function isOwnPrivateEcho(
  db: Pick<DbClient, "from">,
  check: PrivateEchoCheck,
): Promise<boolean> {
  if (!check.senderPhone || !check.messageText.trim()) {
    return false;
  }

  const since = new Date(check.now.getTime() - PRIVATE_ECHO_WINDOW_MS);
  const { data, error } = await db
    .from("chat_messages")
    .select("provider, typed:raw_provider_data->>typeWebhook")
    .eq("tenant_id", check.tenantId)
    .eq("direction", "outbound")
    .in("provider", ECHO_PROVIDERS)
    .eq("message_text", check.messageText)
    .gte("created_at", since.toISOString())
    .order("created_at", { ascending: false })
    .limit(1);

  if (error) {
    console.error("[whatsapp] private echo lookup failed:", error.message);
    return false;
  }

  const latest = data?.[0];
  return !!latest && !keepMirroredMessage(latest, check.messageText);
}

/** Drop a fromMe self-chat mirror when the DB row is not visible yet but the shape is our reply. */
export function shouldIgnoreSelfChatMirror(
  fromMe: boolean,
  messageText: string,
  matchedOutbound: boolean,
): boolean {
  if (matchedOutbound) {
    return true;
  }
  return fromMe && isDefensiveFormattedAgentReply(messageText);
}
