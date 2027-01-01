import type { ToolExecutionContext } from "../tool-context.ts";
import { createChatReadContext } from "./chat-context.ts";
import { executeGetWhatsappMediaLink } from "../executors/get-whatsapp-media-link.ts";

/** A temporary link to a message's file, or why there is none. */
export type MessageMediaUrl = (
  messageId: string,
) => Promise<{ url: string } | { error: string }>;

/**
 * The files of messages a tool may copy into the caller's own org: only messages of that org, not
 * those of partner orgs, and inside the caller's chat scope.
 */
export function ownOrgMediaUrl(context: ToolExecutionContext): MessageMediaUrl {
  const ownOrg = { ...context, accessibleTenantIds: [context.tenantId] };

  return async (messageId) => {
    const link = await executeGetWhatsappMediaLink(
      { message_id: messageId, valid_minutes: 5 },
      ownOrg,
      createChatReadContext(ownOrg),
    );
    return typeof link.url === "string"
      ? { url: link.url }
      : { error: String(link.error ?? "אין קישור לקובץ") };
  };
}
