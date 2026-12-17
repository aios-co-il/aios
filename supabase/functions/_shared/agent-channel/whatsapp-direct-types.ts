import type { GrokWebhookAuth } from "./grok-webhook.ts";

export type GrokWebhookDestination = {
  url: string;
  auth: GrokWebhookAuth;
};

/** Optional overrides when sending to a direct agent. */
export type WhatsAppDirectOptions = {
  grokDestination?: GrokWebhookDestination | null;
};

/** A private WhatsApp message on the line, as the webhook resolved it. */
export type DirectMessage = {
  tenantId: string;
  integrationId: string;
  connectionUserId: string | null;
  senderPhone: string;
  messageText: string;
};

import type { WhatsAppDirectProvider } from "./whatsapp-direct-logic.ts";

export type DirectRouting =
  | { handled: false }
  | {
      handled: true;
      provider: WhatsAppDirectProvider;
      ack: string;
      accepted: boolean;
    };
