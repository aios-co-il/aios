/**
 * Hebrew-first formatting for WhatsApp outbound text (labels and RTL).
 */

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

const KNOWN_AGENT_LABEL_PREFIXES: Array<RegExp> = [
  /^\s*(?:לילו|גרוק|grok|קלוד|claude|קרסר|קורסר|cursor|codex|מענה)(?:\s*bot)?\s*direct\s*:\s*/iu,
  /^\s*(?:לילו|גרוק|grok|קלוד|claude|קרסר|קורסר|cursor|codex|מענה)\s*:\s*/iu,
  /^\s*🤖\s*(?:grok|cursor|claude|codex)\s*:\s*/iu,
];

const LEGACY_ROBOT_PREFIX = /^\s*🤖\s*(?:grok|cursor|claude|codex)\s*:\s*/iu;

const TECHNICAL_LINE_PREFIX = /^(?:https?:\/\/|Error:|Note:|C:\\|mailto:)/i;

const LEADING_SYMBOL = /^(\s*)(\p{Extended_Pictographic}(?:\uFE0F)?)(\s*)/u;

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
  for (let i = 0; i < 12 && rest.length > 0; i++) {
    if (startsWithRtlLetter(rest)) {
      return rest;
    }
    if (rest.startsWith("🤖")) {
      rest = rest.slice(2).trimStart();
      continue;
    }
    const picto = rest.match(/^\p{Extended_Pictographic}(\uFE0F)?/u);
    if (picto) {
      rest = rest.slice(picto[0].length).trimStart();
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

function firstRtlWord(text: string): string | null {
  return text.match(/[\u0590-\u05FF]+/u)?.[0] ?? null;
}

function reorderLeadingDecorationsAfterFirstHebrewWord(line: string): string {
  const trimmed = line.trimStart();
  const stripped = stripLeadingNonRtlDecorations(trimmed);
  if (!startsWithRtlLetter(stripped)) {
    return line;
  }
  const rtlWord = firstRtlWord(stripped);
  if (!rtlWord) {
    return stripped;
  }
  const leadingLen = trimmed.length - stripped.length;
  const leading = trimmed.slice(0, leadingLen).trim();
  if (!leading) {
    return stripped;
  }
  const afterWord = stripped.slice(rtlWord.length).trimStart();
  return `${rtlWord} ${leading}${afterWord ? ` ${afterWord}` : ""}`;
}

/**
 * Ensures the first visible word is Hebrew (or Arabic) so WhatsApp renders RTL, without
 * mangling URLs or technical log prefixes.
 */
export function ensureHebrewFirstLine(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) {
    return trimmed;
  }

  const lines = trimmed.split("\n");
  const firstLine = lines[0] ?? "";
  if (TECHNICAL_LINE_PREFIX.test(firstLine)) {
    return trimmed;
  }

  const withoutEmoji = stripLeadingNonRtlDecorations(firstLine);
  if (startsWithRtlLetter(withoutEmoji)) {
    lines[0] = reorderLeadingDecorationsAfterFirstHebrewWord(firstLine);
    return lines.join("\n");
  }

  if (startsWithRtlLetter(firstLine)) {
    return trimmed;
  }

  const rtlWord = firstRtlWord(withoutEmoji) || firstRtlWord(trimmed);
  if (rtlWord) {
    const symbol = trimmed.match(LEADING_SYMBOL);
    if (symbol) {
      const rest = trimmed.slice(symbol[0].length).trim();
      return `${rtlWord} ${symbol[2]}${rest}`.trim();
    }
  }

  if (/^[A-Za-z]/.test(withoutEmoji)) {
    return `הנה: ${trimmed}`;
  }

  return withoutEmoji || trimmed;
}

function stripKnownAgentLabelPrefix(body: string): string {
  let rest = body;
  for (const pattern of KNOWN_AGENT_LABEL_PREFIXES) {
    const next = rest.replace(pattern, "");
    if (next !== rest) {
      rest = next;
    }
  }
  return rest.replace(LEGACY_ROBOT_PREFIX, "");
}

function normalizeOutboundBody(body: string): string {
  return ensureHebrewFirstLine(stripKnownAgentLabelPrefix(body).trim());
}

/** Formats one outbound WhatsApp message with an optional Hebrew agent label. */
export function formatWhatsAppOutbound(
  body: string,
  label?: WhatsAppOutboundLabel | null,
): string {
  const normalized = normalizeOutboundBody(body);
  if (!label?.displayName?.trim() || label.prefixLine === false) {
    return normalized;
  }
  const name = label.displayName.trim();
  const combined = `${name}:\n${normalized}`.trim();
  return ensureHebrewFirstLine(combined);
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
