/**
 * Shared WhatsApp outbound text: RTL-safe Hebrew-first labels, length limits, and
 * splitting. Every engine path (Carmen brain, Grok Bot, Claude/Cursor direct,
 * project-route replies) should format through here so behaviour stays global.
 */

/** WhatsApp stays readable below about this length; longer text is split. */
export const MAX_WHATSAPP_SEGMENT_CHARS = 3_500;

/** What to show before the body when an agent answers on WhatsApp. */
export type WhatsAppOutboundLabel = {
  /** Hebrew display name shown to the user, e.g. "לילו". */
  displayName: string;
  /**
   * When false, the body is sent as-is (Carmen already speaks in Hebrew). When true,
   * the line opens with "{displayName}:" so WhatsApp lays out RTL correctly.
   */
  prefixLine?: boolean;
};

const LEADING_ENGLISH_LABEL =
  /^(?:[A-Za-z][A-Za-z0-9_-]*|grok|cursor|claude|codex)\s*:\s*/i;

function startsWithRtlLetter(text: string): boolean {
  const code = text.codePointAt(0);
  if (code === undefined) {
    return false;
  }
  return (
    (code >= 0x0590 && code <= 0x05ff) || (code >= 0x0600 && code <= 0x06ff)
  );
}

function stripLeadingNonRtlDecorations(text: string): string {
  let rest = text.trimStart();
  for (let i = 0; i < 8 && rest.length > 0; i++) {
    if (startsWithRtlLetter(rest)) {
      return rest;
    }
    if (rest.startsWith("🤖")) {
      rest = rest.slice(2).trimStart();
      continue;
    }
    const flag = rest.codePointAt(0);
    if (flag !== undefined && flag >= 0x1f1e6 && flag <= 0x1f1ff) {
      rest = rest
        .slice(rest.indexOf(" ") >= 0 ? rest.indexOf(" ") : 2)
        .trimStart();
      continue;
    }
    break;
  }
  return rest;
}

/**
 * Ensures the first visible character is Hebrew (or Arabic) so WhatsApp renders RTL.
 * Strips a leading emoji flag or English agent slug when a Hebrew label is provided.
 */
export function ensureHebrewFirstLine(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) {
    return trimmed;
  }
  if (startsWithRtlLetter(trimmed)) {
    return trimmed;
  }
  const withoutEmoji = stripLeadingNonRtlDecorations(trimmed);
  if (startsWithRtlLetter(withoutEmoji)) {
    return withoutEmoji;
  }
  return withoutEmoji || trimmed;
}

const LEGACY_ROBOT_PREFIX = /^\s*🤖\s*(?:grok|cursor|claude|codex)\s*:\s*/iu;

function normalizeOutboundBody(body: string): string {
  return ensureHebrewFirstLine(
    body
      .replace(LEGACY_ROBOT_PREFIX, "")
      .replace(LEADING_ENGLISH_LABEL, "")
      .trim(),
  );
}

/** Formats one outbound WhatsApp message with an optional Hebrew agent label. */
export function formatWhatsAppOutbound(
  body: string,
  label?: WhatsAppOutboundLabel | null,
): string {
  const normalized = normalizeOutboundBody(body);
  if (!label?.displayName?.trim() || label.prefixLine === false) {
    return clampSegment(normalized);
  }
  const name = label.displayName.trim();
  const combined = `${name}:\n${normalized}`.trim();
  return clampSegment(ensureHebrewFirstLine(combined));
}

/** Legacy direct-agent replies: Hebrew label, no leading emoji. */
export function formatDirectAgentReply(
  displayName: string,
  content: string,
): string {
  return formatWhatsAppOutbound(content, {
    displayName,
    prefixLine: true,
  });
}

function clampSegment(text: string): string {
  if (text.length <= MAX_WHATSAPP_SEGMENT_CHARS) {
    return text;
  }
  return `${text.slice(0, MAX_WHATSAPP_SEGMENT_CHARS)}…`;
}

/**
 * Splits long outbound text into WhatsApp-sized segments. Prefer breaking on
 * newlines, then spaces, so Hebrew paragraphs stay intact.
 */
export function splitWhatsAppSegments(text: string): Array<string> {
  const trimmed = text.trim();
  if (!trimmed) {
    return [];
  }
  if (trimmed.length <= MAX_WHATSAPP_SEGMENT_CHARS) {
    return [trimmed];
  }
  const segments: Array<string> = [];
  let rest = trimmed;
  while (rest.length > MAX_WHATSAPP_SEGMENT_CHARS) {
    const chunk = rest.slice(0, MAX_WHATSAPP_SEGMENT_CHARS);
    const breakAt = Math.max(
      chunk.lastIndexOf("\n"),
      chunk.lastIndexOf(" "),
      Math.floor(MAX_WHATSAPP_SEGMENT_CHARS * 0.75),
    );
    const cut = breakAt > 0 ? breakAt : MAX_WHATSAPP_SEGMENT_CHARS;
    segments.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trimStart();
  }
  if (rest) {
    segments.push(rest);
  }
  return segments;
}
