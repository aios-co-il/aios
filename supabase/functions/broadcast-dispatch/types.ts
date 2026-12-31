// The rows a dispatch run works on.
import type { WhatsappUnsubscribeMode } from "../_shared/broadcast/unsubscribe-mode.ts";
import type { Database, Json, Tables } from "../_shared/database.types.ts";

/** A broadcast the run works (a broadcast_dispatch_candidates row). */
export type Broadcast =
  Database["public"]["Functions"]["broadcast_dispatch_candidates"]["Returns"][number];

export type Recipient = Tables<"broadcast_recipients">;

/** What a broadcast's messages need to offer unsubscribing. */
export type UnsubscribeOffer = {
  /** Names the tenant in the unsubscribe link. */
  tenantSlug: string;
  whatsappMode: WhatsappUnsubscribeMode;
};

/** One recipient's send: the provider's message id, or why it failed. */
export type SendOutcome = {
  ok: boolean;
  messageId?: string;
  error?: string;
  /** The gateway line is disconnected, so nothing goes out until it is back. */
  lineDown?: boolean;
  /** The platform refused the call before it left, so nothing was sent. */
  rateLimited?: boolean;
};

/** An automation stream (no audience source) never completes; it waits for recipients. */
export function isStream(b: {
  origin: string | null;
  audience_filter: Json;
}): boolean {
  const filter = b.audience_filter;
  const source =
    filter && typeof filter === "object" && !Array.isArray(filter)
      ? filter.source
      : undefined;
  return b.origin === "automation" && !source;
}
