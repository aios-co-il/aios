// How an organization's WhatsApp mailings offer to unsubscribe: the link to
// the unsubscribe page (default), or a request to reply "הסר". A reply is
// blacklisted by the chat_messages_whatsapp_unsubscribe_reply trigger. Email
// always carries the link.
import { whatsappUnsubscribeFooter } from "./blacklist.ts";

/** The tenant_settings key; its value is { mode }. */
export const WHATSAPP_UNSUBSCRIBE_SETTING_KEY =
  "broadcast_whatsapp_unsubscribe";

export type WhatsappUnsubscribeMode = "link" | "reply";

/** The stored value's mode; anything unknown keeps the link. */
export function parseWhatsappUnsubscribeMode(
  value: unknown,
): WhatsappUnsubscribeMode {
  return value &&
    typeof value === "object" &&
    "mode" in value &&
    value.mode === "reply"
    ? "reply"
    : "link";
}

/** The last lines of a WhatsApp mailing to a contact. */
export function whatsappMailingFooter(
  mode: WhatsappUnsubscribeMode,
  unsubUrl: string,
): string {
  return mode === "reply"
    ? "\n\nלהסרה מרשימת הדיוור השיבו: הסר"
    : whatsappUnsubscribeFooter(unsubUrl);
}
