import type { DbClient } from "../supabase-clients.ts";
import {
  isOwnPrivateEcho,
  shouldIgnoreSelfChatMirror,
} from "../whatsapp-channel/private-echo.ts";
import { phoneListed } from "./phones.ts";

type SelfEchoMessage = {
  tenantId: string;
  senderPhone: string;
  linePhone: string | null;
  outgoing: boolean;
  messageText: string;
};

/** Self-chat mirrors of our outbound agent replies must not re-trigger routing. */
export async function shouldSkipPrivateSelfEcho(
  sb: DbClient,
  message: SelfEchoMessage,
): Promise<boolean> {
  const toItself = phoneListed(message.senderPhone, [message.linePhone ?? ""]);
  if (!message.outgoing || !toItself || !message.messageText.trim()) {
    return false;
  }
  const matchedOutbound = await isOwnPrivateEcho(sb, {
    tenantId: message.tenantId,
    senderPhone: message.senderPhone,
    messageText: message.messageText,
    now: new Date(),
  });
  return shouldIgnoreSelfChatMirror(
    message.outgoing,
    message.messageText,
    matchedOutbound,
  );
}
