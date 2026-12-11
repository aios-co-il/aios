import type { ManusEvent } from "../payload/normalize.ts";
import type { Contact } from "../turn/contact.ts";
import type { ManusLine } from "../turn/context.ts";
import { resolveMessageText } from "../voice/resolve-text.ts";
import { bindGroupActivation } from "./activation.ts";
import { readGroupAuthor } from "./author.ts";
import { groupCarmenTurn } from "./carmen-turn.ts";
import { groupChatIdOf, groupTenantOf } from "./chat.ts";
import { dropGroupRepeat } from "./guards.ts";
import { pairGroupAuthor } from "./paired-author.ts";
import { storeGroupTurn } from "./store.ts";
import type { GroupTurn } from "./turn.ts";

/**
 * A group message: skip client/lead matching, but store it for audit and
 * still let Carmen (or the group's project) answer in the group.
 */
export async function handleGroupMessage(
  line: ManusLine,
  event: ManusEvent,
  contact: Contact,
  messageId: string,
): Promise<Response> {
  const { payload, msgContainer } = event;
  const groupChatId = groupChatIdOf(payload, contact);
  const groupTenantId = await groupTenantOf(line, groupChatId);

  const resolvedGroupMsg = await resolveMessageText(payload, msgContainer, {
    ...line.mediaAuth,
    tenantId: groupTenantId,
  });
  const senderName = (payload.senderName ||
    payload.fromName ||
    payload.authorName ||
    null) as string | null;
  const author = await readGroupAuthor(line, event, groupChatId);
  const turn: GroupTurn = {
    ...author,
    groupChatId,
    groupTenantId,
    messageId,
    messageText: resolvedGroupMsg.messageText,
    voiceMeta: resolvedGroupMsg.voiceMeta,
    resolvedGroupMsg,
    senderName,
  };

  await pairGroupAuthor(line, turn);
  const dropped = await dropGroupRepeat(line, contact, turn);
  if (dropped) {
    return dropped;
  }

  await storeGroupTurn(line, payload, contact, turn);
  await bindGroupActivation(line, contact, turn);
  return await groupCarmenTurn(line, event, contact, turn);
}
