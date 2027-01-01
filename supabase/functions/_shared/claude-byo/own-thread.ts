/**
 * What a member and their own Claude said lately in every place: WhatsApp, the app, a call and
 * Claude itself (own_claude_thread_for_message). It goes with the member's message, since each
 * fire opens a new session that remembers nothing. The database returns it only for the member's
 * own message: one from another allowed phone gets none.
 */
import type { DbClient } from "../supabase-clients.ts";

const MESSAGE_CHARS = 1000;

const PLACES: Record<string, string> = {
  whatsapp: "בוואטסאפ",
  app: "באפליקציה",
  call: "בשיחה קולית",
  claude: "ב-Claude",
};

type ThreadMessage = {
  surface: string;
  role: string;
  content: string;
};

/** Who wrote: the member, and the phone when the message came from WhatsApp. */
type Writer = { tenantId: string; userId: string; phone?: string };

/** The member's last messages, oldest first; none when they can't be read. */
export async function recentOwnThread(
  db: DbClient,
  writer: Writer,
): Promise<Array<ThreadMessage>> {
  const { data, error } = await db.rpc("own_claude_thread_for_message", {
    p_tenant_id: writer.tenantId,
    p_user_id: writer.userId,
    p_phone: writer.phone,
  });
  if (error) {
    console.error(`[claude-byo] own thread not read: ${error.message}`);
    return [];
  }
  return data ?? [];
}

/** One line a message: who said it, where, and the words, cut short. */
export function threadLines(messages: ReadonlyArray<ThreadMessage>): string {
  return messages
    .map(({ role, surface, content }) => {
      const speaker = role === "user" ? "המשתמש" : "התשובה";
      return `${speaker} (${PLACES[surface] ?? surface}): ${content.slice(0, MESSAGE_CHARS)}`;
    })
    .join("\n");
}
