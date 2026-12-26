/** Where a project's answer is recorded: its conversation, and when the request was answered. */
import type { DbClient } from "../_shared/supabase-clients.ts";
import { insertMessage } from "../_shared/agent-channel/store.ts";
import { privateChatMark } from "../_shared/project-routes/conversation.ts";
import type { ChannelAttachment } from "../_shared/agent-channel/types.ts";
import type { ProjectRequest } from "./request.ts";

/** Writes the answer, with its kept files, where the open chat shows it at once. */
export async function saveAnswer(
  sb: DbClient,
  request: ProjectRequest,
  text: string,
  attachments: Array<ChannelAttachment>,
): Promise<string> {
  const { row } = await insertMessage(sb, {
    tenant_id: request.tenant_id,
    conversation_id: request.conversation_id,
    role: "assistant",
    speaker: "claude",
    channel: "claude",
    content: text,
    metadata: {
      project_label: request.label,
      project_emoji: request.emoji,
      project_request_id: request.id,
      ...privateChatMark(request.reply_whatsapp),
      ...(attachments.length ? { attachments } : {}),
    },
  });
  return row.id;
}

/** Records when the project last answered; a failed write is logged, the answer stands. */
export async function markReplied(
  sb: DbClient,
  request: ProjectRequest,
  logger: Pick<Console, "error">,
): Promise<void> {
  const { error } = await sb
    .from("carmen_project_requests")
    .update({ last_reply_at: new Date().toISOString() })
    .eq("tenant_id", request.tenant_id)
    .eq("id", request.id);
  if (error) {
    logger.error(
      `[carmen-project-reply] last_reply_at for ${request.id}: ${error.message}`,
    );
  }
}
