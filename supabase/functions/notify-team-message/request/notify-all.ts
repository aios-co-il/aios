// Sends the notice to every target of the channel, or to the one target the
// request names (targetOverride), and answers what was sent.
import type { DbClient } from "../../_shared/supabase-clients.ts";
import { reply } from "../respond.ts";
import { groupChatId, phoneChatId } from "../send/chat-id.ts";
import { findGreenLine } from "../send/green-line.ts";
import { greenSender } from "../send/green-sender.ts";
import { noticeText } from "../send/notice-text.ts";
import { notifyTargets } from "../targets/notify-targets.ts";
import { loadTeamMembers } from "../targets/team-members.ts";
import { notifyOne } from "./notify-one.ts";
import type { NotifyRequest } from "./notify-request.ts";

/** Notifies the channel's members; never sends to the sender. */
export async function notifyAll(
  db: DbClient,
  request: NotifyRequest,
  senderId: string,
): Promise<Response> {
  const team = await loadTeamMembers(db, request.channelId, senderId);
  if ("reason" in team) {
    return reply(
      team.reason
        ? { success: true, notified: 0, reason: team.reason }
        : { success: true, notified: 0 },
    );
  }
  const { groups, phones } = notifyTargets(team);
  if (phones.length === 0 && groups.size === 0) {
    return reply({
      success: true,
      notified: 0,
      reason: "No phone numbers or groups found",
    });
  }
  const line = await findGreenLine(db, request.tenantId, senderId);
  if (!line) {
    return reply({ error: "Green API not configured." }, 400);
  }
  const sender = greenSender(line, noticeText(request));
  if (request.targetOverride) {
    return await notifyOne(sender, request.targetOverride, team);
  }
  for (const group of groups) {
    const chatId = groupChatId(group);
    await sender.send(chatId, `קבוצה: ${chatId}`);
  }
  for (const target of phones) {
    await sender.send(phoneChatId(target.phone), target.name);
  }
  return reply({
    success: true,
    notified: sender.sent(),
    total: phones.length + groups.size,
    groups: groups.size,
    errors: sender.errors().length > 0 ? sender.errors() : undefined,
  });
}
