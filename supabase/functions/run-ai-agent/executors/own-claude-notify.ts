import { signOwnReminder } from "../../_shared/claude-byo/reminder-proof.ts";
import type { ToolWhatsAppNotify } from "../tool-context.ts";

/** The reminder's destination as stored: an own_claude one is signed, any other is kept as it is. */
export async function signedReminderNotify(
  notify: ToolWhatsAppNotify | null | undefined,
  owner: { tenantId: string; actorUserId?: string | null },
  message: string,
): Promise<ToolWhatsAppNotify | null | undefined> {
  if (
    notify?.surface !== "own_claude" ||
    !notify.chat_id ||
    !owner.actorUserId
  ) {
    return notify;
  }
  const proof = await signOwnReminder({
    tenantId: owner.tenantId,
    userId: owner.actorUserId,
    chatId: notify.chat_id,
    message,
  });
  return { ...notify, proof };
}
