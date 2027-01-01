/** The recent messages of one WhatsApp group, as its Claude run and the check on a project's answer read them. */
import type { DbClient } from "../supabase-clients.ts";

const HISTORY_MS = 14 * 24 * 60 * 60_000;
const MAX_MESSAGES = 60;
const MESSAGE_CHARS = 1500;

/** One message of the group: who wrote it, when, and what. */
export type GroupLine = { at: string; from: string; text: string };

/** The group's last messages, oldest first; throws when a read fails. */
export async function groupMessages(
  sb: DbClient,
  chat: { tenant_id: string; group_chat_id: string },
  now = Date.now(),
): Promise<Array<GroupLine>> {
  const group = await sb
    .from("whatsapp_groups")
    .select("id")
    .eq("tenant_id", chat.tenant_id)
    .eq("group_chat_id", chat.group_chat_id)
    .eq("is_blocked", false)
    .maybeSingle();
  if (group.error) {
    throw new Error(`group: ${group.error.message}`);
  }
  if (!group.data) {
    return [];
  }

  const { data, error } = await sb
    .from("chat_messages")
    .select("direction, message_text, sender_name, sender_phone, created_at")
    .eq("tenant_id", chat.tenant_id)
    .eq("group_id", group.data.id)
    .eq("is_blocked", false)
    .gte("created_at", new Date(now - HISTORY_MS).toISOString())
    .order("created_at", { ascending: false })
    .limit(MAX_MESSAGES);
  if (error) {
    throw new Error(`group messages: ${error.message}`);
  }
  return data
    .filter((row) => row.message_text.trim())
    .map((row) => ({
      at: row.created_at ?? "",
      from:
        row.sender_name ||
        row.sender_phone ||
        (row.direction === "outbound" ? "הקו שלנו" : "לא מזוהה"),
      text: row.message_text.trim().slice(0, MESSAGE_CHARS),
    }))
    .reverse();
}
