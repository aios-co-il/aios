import type { TaskNotify } from "../task-run.ts";
import {
  replyDestinationIsConsistent,
  requireOriginChatId,
} from "../../_shared/carmen-session-identity.ts";

/** Whether the notify target is a WhatsApp chat pinned to a valid originating chat id. */
export function originatingNotifyIsValid(
  notify: Partial<TaskNotify> | null | undefined,
): boolean {
  if (!notify || notify.surface !== "whatsapp") {
    return false;
  }
  const origin = requireOriginChatId(notify.chat_id);
  if (!origin.ok) {
    return false;
  }
  return replyDestinationIsConsistent({
    chatId: origin.chatId,
    isGroup: !!notify.is_group,
  });
}
