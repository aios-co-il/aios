/**
 * Private self-chat echo guard: Manus mirrors our outbound agent replies on the owner's line
 * back as fromMe events; they must not re-trigger project or direct routing (QA F1).
 */
import type { Database } from "../database.types.ts";
import type { DbClient } from "../supabase-clients.ts";
import { keepMirroredMessage } from "./echo-keep.ts";
import { PRIVATE_ECHO_WINDOW_MS } from "./echo-window.ts";
import { privateEchoChatKey } from "./chat-key.ts";
import { matchesOutboundFingerprint } from "./outbound-fingerprint.ts";

export { PRIVATE_ECHO_WINDOW_MS } from "./echo-window.ts";

type ChatProvider = Database["public"]["Enums"]["chat_provider"];

const ECHO_PROVIDERS: Array<ChatProvider> = ["manus_wa", "green_api"];

export type PrivateEchoCheck = {
  tenantId: string;
  /** Counterpart phone or remote JID for the private chat. */
  chatKey: string;
  /** Stored on chat_messages.sender_phone for outbound rows. */
  senderPhone: string;
  messageText: string;
  now: Date;
};

/**
 * @deprecated Prefer outbound fingerprint + DB match; kept for tests that assert label shape.
 */
export function isDefensiveFormattedAgentReply(messageText: string): boolean {
  return /^[^\n:]{1,64}:\n[^\s]/u.test(messageText.trim());
}

/** Whether this mirror matches a recent outbound we sent (tenant + chat scoped). */
export async function isOwnPrivateEcho(
  db: Pick<DbClient, "from">,
  check: PrivateEchoCheck,
): Promise<boolean> {
  const scopedKey = privateEchoChatKey(check.chatKey);
  if ((!scopedKey && !check.senderPhone) || !check.messageText.trim()) {
    return false;
  }

  if (
    matchesOutboundFingerprint(
      {
        tenantId: check.tenantId,
        chatKey: scopedKey,
        messageText: check.messageText,
      },
      check.now,
    )
  ) {
    return true;
  }

  const since = new Date(check.now.getTime() - PRIVATE_ECHO_WINDOW_MS);
  const { data, error } = await db
    .from("chat_messages")
    .select("provider, typed:raw_provider_data->>typeWebhook")
    .eq("tenant_id", check.tenantId)
    .eq("sender_phone", check.senderPhone)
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

/** Drop a fromMe self-chat mirror only when it matches a recent outbound we sent. */
export function shouldIgnoreSelfChatMirror(
  fromMe: boolean,
  matchedOutbound: boolean,
): boolean {
  return fromMe && matchedOutbound;
}
