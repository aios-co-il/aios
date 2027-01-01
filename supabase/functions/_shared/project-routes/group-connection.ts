/**
 * A WhatsApp group answered by the org's group connection (20270101140000): each message starts
 * one run of a Claude routine that holds nothing but this group. The run reaches AIOS through
 * claude-group-mcp, with a one-time key that opens the group the message came from.
 */
import type { CarmenWaNotify } from "../carmen-session-identity.ts";
import { loadOrgAssistantName } from "../carmen/carmen-agent-row.ts";
import type { DbClient } from "../supabase-clients.ts";
import type { HandOffOutcome } from "./hand-off.ts";

const NOT_DELIVERED = "ההודעה לא עברה, אפשר לנסות שוב בעוד כמה דקות.";

/** Whether the org's connection answers this group; a failed lookup counts as no, and is logged. */
export async function groupConnected(
  sb: DbClient,
  tenantId: string,
  groupChatId: string,
): Promise<boolean> {
  const { data, error } = await sb
    .from("claude_group_chats")
    .select("group_chat_id")
    .eq("tenant_id", tenantId)
    .eq("group_chat_id", groupChatId)
    .maybeSingle();
  if (error) {
    console.error(
      `[project-routes] group connection lookup failed: ${error.message}`,
    );
  }
  return Boolean(data);
}

/** The name the connection's receipts carry in the group: the org's own assistant. */
export async function groupSignature(
  sb: DbClient,
  tenantId: string,
): Promise<{ label: string; emoji: null }> {
  return { label: await loadOrgAssistantName(sb, tenantId), emoji: null };
}

/** Starts a run for the message; its answer returns to `target`, the group itself. */
export async function fireGroupConnection(
  sb: DbClient,
  target: CarmenWaNotify,
  content: string,
): Promise<HandOffOutcome> {
  const { error } = await sb.rpc("claude_group_fire", {
    p_reply_whatsapp: { ...target },
    p_message: content,
  });
  if (error) {
    console.error(`[project-routes] group run failed: ${error.message}`);
    return { status: "failed", reply: NOT_DELIVERED };
  }
  return { status: "sent", reply: "" };
}
