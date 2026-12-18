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
  sliceGraphemes,
  splitWhatsAppSegments,
} from "./outbound-split.ts";
