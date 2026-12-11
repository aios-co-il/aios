/**
 * The WhatsApp target of a bound group's project answers (aios#1624).
 */
import type { DbClient } from "../supabase-clients.ts";
import type { CarmenWaNotify } from "../carmen-session-identity.ts";
import { findCarmenSessionAutomation } from "../carmen.ts";
import type { GroupMessage } from "./group.ts";

/**
 * Where the project's answers go: the group, through the Carmen automation of the line the
 * message arrived on. The automation is resolved now, while that line is known: a reply looked up
 * later without it skips every automation pinned to a line and finds none for the group.
 */
export async function groupReplyTarget(
  sb: DbClient,
  message: GroupMessage,
  authorPhone: string | null,
): Promise<CarmenWaNotify> {
  const automation = await findCarmenSessionAutomation(
    sb,
    message.tenantId,
    message.integrationId,
    {
      isGroup: true,
      chatId: message.groupChatId,
      phoneNumber: authorPhone,
    },
  );
  if (!automation) {
    console.warn(
      `[project-routes] no Carmen automation serves group ${message.groupChatId} on its line`,
    );
  }
  return {
    surface: "whatsapp",
    tenant_id: message.tenantId,
    automation_id: automation?.id ?? null,
    connection_user_id: message.connectionUserId,
    chat_id: message.groupChatId,
    phone_number: authorPhone,
    is_group: true,
  };
}
