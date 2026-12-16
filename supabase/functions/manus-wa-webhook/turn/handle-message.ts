import { handleGroupMessage } from "../group/handle-group.ts";
import type { ManusEvent } from "../payload/normalize.ts";
import { handlePrivateMessage } from "../private/handle-private.ts";
import { resolveMessageText } from "../voice/resolve-text.ts";
import { answerActivation } from "./activation.ts";
import { claimMessage } from "./claim.ts";
import { readContact } from "./contact.ts";
import type { ManusLine, TurnText } from "./context.ts";
import { dropOwnEcho } from "./echo.ts";
import { pairWithGreenOutbound } from "./green-pairing.ts";
import { resolveLidThroughCarmen } from "./lid-carmen.ts";
import { resolveLidFallback } from "./lid-fallback.ts";
import { resolveLidFromPayload } from "./lid-payload.ts";

/**
 * A message event: read its text, find who it is with (resolving an @lid
 * sender), claim it once, then handle it as a group or a private message.
 */
export async function handleMessage(
  line: ManusLine,
  event: ManusEvent,
): Promise<Response> {
  const { payload, msgContainer } = event;
  const contact = readContact(payload, line.settings);
  const resolvedMsg = await resolveMessageText(
    payload,
    msgContainer,
    line.mediaAuth,
  );
  const text: TurnText = {
    messageId: String(payload.messageId || payload.id || ""),
    messageText: resolvedMsg.messageText,
    voiceMeta: resolvedMsg.voiceMeta,
    resolvedMsg,
  };

  await resolveLidFromPayload(line, payload, contact);
  const early =
    (await claimMessage(line, text)) ??
    (await answerActivation(line, event, contact, text)) ??
    (await dropOwnEcho(line, contact, text));
  if (early) {
    return early;
  }

  await pairWithGreenOutbound(line, contact, text);
  await resolveLidThroughCarmen(line, payload, contact, text);
  await resolveLidFallback(line, payload, contact, text);
  if (contact.isGroup) {
    return await handleGroupMessage(line, event, contact, text.messageId);
  }
  return await handlePrivateMessage(line, event, contact, text);
}
