import { ownClaudeChat } from "../../_shared/claude-byo/own-chat.ts";
import type { DbClient } from "../../_shared/supabase-clients.ts";
import type { ToolWhatsAppNotify } from "../tool-context.ts";
import { CLAUDE_BYO_CALLER } from "./member-caller.ts";

/**
 * Where a reminder asked from a person's own Claude goes: their own WhatsApp chat with it. A direct
 * call carries no chat, so without this the task ran as AI work and the reminder never arrived.
 * run-agent-task reads the chat again when the reminder is due (steps/own-claude-reminder.ts).
 */
export async function ownClaudeNotify(
  sb: DbClient,
  call: { caller: string; name: string; tenantId: string; userId: string },
): Promise<ToolWhatsAppNotify | null> {
  if (call.caller !== CLAUDE_BYO_CALLER || call.name !== "create_agent_task") {
    return null;
  }
  const chat = await ownClaudeChat(sb, call.tenantId, call.userId);
  return chat
    ? {
        surface: "own_claude",
        tenant_id: call.tenantId,
        connection_user_id: call.userId,
        chat_id: `${chat.phone}@c.us`,
        phone_number: chat.phone,
        is_group: false,
      }
    : null;
}
