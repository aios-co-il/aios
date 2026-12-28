import type { GrokWebhookAuth } from "./grok-webhook.ts";

export type GrokWebhookDestination = {
  url: string;
  auth: GrokWebhookAuth;
};

/** Project-route context when a named agent (לילו, CTO, …) uses a direct engine. */
export type WhatsAppProjectRouteContext = {
  id: string;
  label: string;
  trigger_word: string;
  aliases?: Array<string>;
};

/** Optional overrides when sending to a direct agent. */
export type WhatsAppDirectOptions = {
  grokDestination?: GrokWebhookDestination | null;
  projectRoute?: WhatsAppProjectRouteContext | null;
  correlationId?: string | null;
  /** Give Cursor the owner's shared memory with the message, as Grok always gets it. */
  sharedMemory?: boolean;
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
