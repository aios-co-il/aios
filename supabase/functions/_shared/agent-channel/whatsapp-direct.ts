// WhatsApp → direct channel (Claude / Cursor) without Carmen's brain.
// "קלוד ..." / "קרסר ..." from the tenant owner's own phone in a private chat
// goes straight to the agent; the agent's callback reply is sent back to WhatsApp.
import { launchClaude, launchCloudDirect } from "./direct.ts";
import { setConversationStatus } from "./store.ts";
import {
  LABEL,
  parseWhatsAppDirectCommand,
  type WhatsAppDirectProvider,
} from "./whatsapp-direct-logic.ts";
import { loadOwnerGrokDestination } from "../project-routes/grok-destination.ts";
import { openWhatsAppDirectSession } from "./whatsapp-direct-session.ts";
import type {
  DirectMessage,
  DirectRouting,
  WhatsAppDirectOptions,
} from "./whatsapp-direct-types.ts";

export type {
  GrokWebhookDestination,
  WhatsAppDirectOptions,
} from "./whatsapp-direct-types.ts";
export { parseWhatsAppDirectCommand } from "./whatsapp-direct-logic.ts";

/** "קלוד …" / "קרסר …" / "גרוק …" from the owner goes straight to that agent. */
export function routeWhatsAppDirect(
  args: DirectMessage,
): Promise<DirectRouting> {
  const command = parseWhatsAppDirectCommand(args.messageText);
  if (!command) {
    return Promise.resolve({ handled: false });
  }
  return sendWhatsAppDirect(args, command);
}

/**
 * Sends the owner's text to one direct agent; its answer comes back to the chat. Also the
 * fallback when a Claude project could not take a message (project-routes/private.ts).
 */
export async function sendWhatsAppDirect(
  args: DirectMessage,
  command: { provider: WhatsAppDirectProvider; content: string },
  options: WhatsAppDirectOptions = {},
): Promise<DirectRouting> {
  const opened = await openWhatsAppDirectSession(args, command, options);
  if (!opened.ok) {
    return { handled: false };
  }
  const { sb, ctx, sessionMetadata } = opened;
  const ownerUserId = args.connectionUserId;
  if (!ownerUserId) {
    return { handled: false };
  }
  const label = LABEL[command.provider];
  let grokDestination = options.grokDestination ?? null;
  if (command.provider === "grok" && !grokDestination) {
    grokDestination = await loadOwnerGrokDestination(
      sb,
      args.tenantId,
      ownerUserId,
    );
  }
  try {
    const result =
      command.provider === "claude"
        ? await launchClaude(ctx, undefined, { sessionMetadata })
        : await launchCloudDirect(ctx, command.provider, undefined, undefined, {
            sessionMetadata,
            grokDestination,
            sharedMemory: options.sharedMemory,
          });
    await setConversationStatus(sb, ctx.conversationId, result.status);
  } catch (e) {
    await setConversationStatus(sb, ctx.conversationId, "error");
    const reason = String((e as Error)?.message ?? e).slice(0, 300);
    return {
      handled: true,
      accepted: false,
      provider: command.provider,
      ack: `לא הצלחתי לשלוח ל-${label}: ${reason}`,
    };
  }

  return {
    handled: true,
    accepted: true,
    provider: command.provider,
    // Interim "sent to …" lines are suppressed by callers; async replies land directly.
    ack: "",
  };
}
