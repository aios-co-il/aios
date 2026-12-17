/**
 * Shared WhatsApp outbound text: RTL-safe Hebrew-first labels, length limits, and
 * splitting. Every engine path (Carmen brain, Grok Bot, Claude/Cursor direct,
 * project-route replies) should format through here so behaviour stays global.
 */
export {
  type WhatsAppOutboundLabel,
  ensureHebrewFirstLine,
  formatDirectAgentReply,
  formatWhatsAppOutbound,
} from "./outbound-core.ts";
export {
  MAX_WHATSAPP_SEGMENT_CHARS,
  MAX_WHATSAPP_SEGMENTS,
  MAX_WHATSAPP_SEGMENTS_HARD,
  sliceGraphemes,
  splitWhatsAppSegments,
} from "./outbound-split.ts";
import { recordOutboundFingerprint } from "./outbound-fingerprint.ts";

export { recordOutboundFingerprint } from "./outbound-fingerprint.ts";

/** Remember outbound text for the private echo guard before the DB row exists. */
export function rememberWhatsAppOutboundEcho(args: {
  tenantId: string;
  chatKey: string;
  message: string;
}): void {
  recordOutboundFingerprint({
    tenantId: args.tenantId,
    chatKey: args.chatKey,
    messageText: args.message,
  });
}
