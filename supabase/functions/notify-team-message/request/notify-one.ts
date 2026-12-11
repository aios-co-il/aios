// A targetOverride sends the notice to one target only: "group" (the group
// overrideGroup picks) or "contact" with a phone. Any other value sends none.
import { reply } from "../respond.ts";
import { fieldOf } from "./field-of.ts";
import { groupChatId, phoneChatId } from "../send/chat-id.ts";
import type { GreenSender } from "../send/green-sender.ts";
import { overrideGroup } from "../targets/override-group.ts";
import type { TeamMembers } from "../targets/team-members.ts";

/** Sends to the one target and answers the count. */
export async function notifyOne(
  sender: GreenSender,
  targetOverride: unknown,
  team: TeamMembers,
): Promise<Response> {
  const type = fieldOf(targetOverride, "type");
  const phone = fieldOf(targetOverride, "phone");
  if (type === "group") {
    const link = overrideGroup(team);
    if (!link) {
      return reply({
        success: true,
        notified: 0,
        reason: "אין קבוצה משויכת לערוץ",
      });
    }
    const chatId = groupChatId(link);
    await sender.send(chatId, `קבוצה: ${chatId}`);
  } else if (type === "contact" && phone) {
    if (typeof phone !== "string") {
      throw new TypeError("targetOverride.phone must be a string");
    }
    await sender.send(
      phoneChatId(phone),
      String(fieldOf(targetOverride, "name") || "איש קשר"),
    );
  }
  return reply({
    success: true,
    notified: sender.sent(),
    total: 1,
    errors: sender.errors().length > 0 ? sender.errors() : undefined,
  });
}
