// The body TeamChat posts after a message: the channel, its tenant, the text
// and optionally one target (targetOverride) instead of every member.
import { fieldOf } from "./field-of.ts";

export type NotifyRequest = {
  channelId: unknown;
  tenantId: unknown;
  messageContent: unknown;
  senderName: unknown;
  channelName: unknown;
  tenantSlug: unknown;
  targetOverride: unknown;
};

/** Reads the body; a body that is not a JSON object throws (answered 500). */
export async function readNotifyRequest(req: Request): Promise<NotifyRequest> {
  const body: unknown = await req.json();
  if (body === null || body === undefined) {
    throw new TypeError("The request body is empty");
  }
  return {
    channelId: fieldOf(body, "channelId"),
    tenantId: fieldOf(body, "tenantId"),
    messageContent: fieldOf(body, "messageContent"),
    senderName: fieldOf(body, "senderName"),
    channelName: fieldOf(body, "channelName"),
    tenantSlug: fieldOf(body, "tenantSlug"),
    targetOverride: fieldOf(body, "targetOverride"),
  };
}
