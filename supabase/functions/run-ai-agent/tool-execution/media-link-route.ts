import type { ToolExecutionContext } from "../tool-context.ts";
import { createChatReadContext } from "./chat-context.ts";
import { executeGetWhatsappMediaLink } from "../executors/get-whatsapp-media-link.ts";

/** get_whatsapp_media_link reads a chat message, so it runs inside the caller's chat scope. */
export function getWhatsappMediaLinkRoute(
  args: Record<string, unknown>,
  context: ToolExecutionContext,
): unknown {
  return executeGetWhatsappMediaLink(
    args as Parameters<typeof executeGetWhatsappMediaLink>[0],
    context,
    createChatReadContext(context),
  );
}
