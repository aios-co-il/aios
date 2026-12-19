/**
 * Private self-chat echo guard: Manus mirrors our outbound replies on the owner's line back as
 * fromMe events; they must not re-trigger project or direct routing (QA F1). A mirror is ours
 * when it matches a send on the same line and chat: its outbound intent, or a chat_messages row
 * a sender wrote. Label shape alone never drops a message.
 */
import type { DbClient } from "../supabase-clients.ts";
import { phoneMatchKey } from "../telephony/phone.ts";
import { consumeOutboundIntent } from "./outbound-intent.ts";

/** How far back a chat_messages row still explains a matching mirror on the same chat. */
export const PRIVATE_ECHO_WINDOW_MS = 2 * 60 * 1000;

export type PrivateEchoCheck = {
  tenantId: string;
  /** The line the mirror arrived on. */
  integrationId: string;
  /** The chat's phone: the line's own phone for its chat with itself. */
  chatPhone: string;
  messageText: string;
  now: Date;
};

/** What showed the mirror is our own send. */
export type PrivateEchoSource = "outbound_intent" | "chat_messages";

/** The send this mirror repeats, or null when it is a message the owner typed. */
export async function ownPrivateEchoSource(
  db: Pick<DbClient, "from">,
  check: PrivateEchoCheck,
): Promise<PrivateEchoSource | null> {
  const chatKey = phoneMatchKey(check.chatPhone);
  if (!chatKey || !check.messageText.trim()) {
    return null;
  }
  const intent = {
    tenantId: check.tenantId,
    integrationId: check.integrationId,
    phone: check.chatPhone,
    messageText: check.messageText,
  };
  if (await consumeOutboundIntent(db, intent, check.now)) {
    return "outbound_intent";
  }
  return (await sentRecently(db, check, chatKey)) ? "chat_messages" : null;
}

/**
 * Whether a sender wrote this text to this chat from this line within the window. Every sender
 * sets sent_by_user_id (send-manus-wa-message) and manus-wa-webhook never does, so the row the
 * webhook stores for the message being checked is not taken for its own echo.
 */
async function sentRecently(
  db: Pick<DbClient, "from">,
  check: PrivateEchoCheck,
  chatKey: string,
): Promise<boolean> {
  const since = new Date(check.now.getTime() - PRIVATE_ECHO_WINDOW_MS);
  const { data, error } = await db
    .from("chat_messages")
    .select("id")
    .eq("tenant_id", check.tenantId)
    .eq("integration_id", check.integrationId)
    .eq("provider", "manus_wa")
    .eq("direction", "outbound")
    .not("sent_by_user_id", "is", null)
    .like("sender_phone", `%${chatKey}`)
    .eq("message_text", check.messageText)
    .gte("created_at", since.toISOString())
    .limit(1);

  if (error) {
    console.error("[whatsapp] private echo lookup failed:", error.message);
    return false;
  }
  return (data?.length ?? 0) > 0;
}
