// A message a change carries (live, an echo of our own send, or history),
// as collectWebhookMessages reads it, and what storing it found.
import type { collectWebhookMessages } from "../../_shared/meta-whatsapp.ts";

export type WebhookMessage = ReturnType<typeof collectWebhookMessages>[number];

/** The WhatsApp profile name of each number in the change. */
export type ContactNames = Map<string, string>;

export type StoredMessage = {
  messageId: string;
  /** The phone digits contacts are matched on (the 9-digit form first). */
  suffix: string;
  rawProviderData: Record<string, unknown>;
};

/** A live message from the contact, which can warm a lead or wake Carmen. */
export function isLiveInbound(item: WebhookMessage): boolean {
  return item.source === "live" && item.direction === "inbound";
}
