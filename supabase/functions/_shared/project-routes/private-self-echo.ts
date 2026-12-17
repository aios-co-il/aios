import type { DbClient } from "../supabase-clients.ts";
import { ownPrivateEchoSource } from "../whatsapp-channel/private-echo.ts";
import { phoneListed } from "./phones.ts";

type SelfEchoMessage = {
  tenantId: string;
  integrationId: string;
  senderPhone: string;
  linePhone: string | null;
  outgoing: boolean;
  messageText: string;
};

/**
 * Self-chat mirrors of our own outbound sends must not re-trigger routing (a focused chat would
 * hand them to its project again). Each drop is logged with what matched it.
 */
export async function shouldSkipPrivateSelfEcho(
  sb: DbClient,
  message: SelfEchoMessage,
): Promise<boolean> {
  const toItself = phoneListed(message.senderPhone, [message.linePhone ?? ""]);
  if (!message.outgoing || !toItself || !message.messageText.trim()) {
    return false;
  }
  const source = await ownPrivateEchoSource(sb, {
    tenantId: message.tenantId,
    integrationId: message.integrationId,
    chatPhone: message.senderPhone,
    messageText: message.messageText,
    now: new Date(),
  });
  if (source) {
    console.log(`[project-routes] self-chat echo dropped (${source})`, {
      reason: "mirror_of_own_send",
      source,
      tenantId: message.tenantId,
      integrationId: message.integrationId,
      preview: message.messageText.slice(0, 40),
    });
  }
  return source !== null;
}
