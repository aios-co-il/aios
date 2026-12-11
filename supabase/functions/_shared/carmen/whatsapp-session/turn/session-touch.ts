import type { DbClient } from "../../../supabase-clients.ts";

/** Keeps a session warm without a reply: only its last activity moves. */
export async function touchSession(
  supabase: DbClient,
  sessionId: string,
): Promise<void> {
  await supabase
    .from("carmen_whatsapp_sessions")
    .update({ last_message_at: new Date().toISOString() })
    .eq("id", sessionId);
}
