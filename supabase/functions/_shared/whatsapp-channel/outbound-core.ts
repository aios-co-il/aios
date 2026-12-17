/**
 * Hebrew-first formatting for WhatsApp outbound text (labels and RTL). A labelled message opens
 * with the label's Hebrew name; an unlabelled English- or URL-first body is led with "מענה:"; a
 * line that opens with emoji before a Hebrew word moves them after that word.
 */
import { graphemes } from "./outbound-graphemes.ts";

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

/** Opens the label of a reply whose route has no Hebrew name: "מענה מ-CTO:". */
const HEBREW_REPLY_WORD = "מענה";

const KNOWN_AGENT_LABEL_PREFIXES: Array<RegExp> = [
  /^\s*(?:לילו|גרוק|grok|קלוד|claude|קרסר|קורסר|cursor|codex|מענה)(?:\s*bot)?\s*direct\s*:\s*/iu,
  /^\s*(?:לילו|גרוק|grok|קלוד|claude|קרסר|קורסר|cursor|codex|מענה)\s*:\s*/iu,
  /^\s*🤖\s*(?:grok|cursor|claude|codex)\s*:\s*/iu,
];

const LEGACY_ROBOT_PREFIX = /^\s*🤖\s*(?:grok|cursor|claude|codex)\s*:\s*/iu;

/** An emoji or flag grapheme; keycaps ("1️⃣") count as text, since lists number with them. */
const SYMBOL_GRAPHEME = /\p{Extended_Pictographic}|\p{Regional_Indicator}/u;

/** Whether [text] opens with a Hebrew (or Arabic) letter. */
function startsWithRtlLetter(text: string): boolean {
  const code = text.codePointAt(0);
  if (code === undefined) {
    return false;
  }
  return (
    (code >= 0x0590 && code <= 0x05ff) || (code >= 0x0600 && code <= 0x06ff)
  );
}

/** The emoji graphemes (with their spacing) a line opens with, and the text after them. */
function splitLeadingSymbols(line: string): { symbols: string; rest: string } {
  let end = 0;
  let symbolEnd = 0;
  for (const grapheme of graphemes(line)) {
    if (/^\s+$/u.test(grapheme)) {
      end += grapheme.length;
      continue;
    }
    if (!SYMBOL_GRAPHEME.test(grapheme)) {
      break;
    }
    end += grapheme.length;
    symbolEnd = end;
  }
  return {
    symbols: line.slice(0, symbolEnd).trim(),
    rest: symbolEnd > 0 ? line.slice(end) : line,
  };
}

/** Whether the first line already opens with a Hebrew word for WhatsApp RTL. */
function firstLineStartsWithHebrewWord(line: string): boolean {
  const trimmed = line.trimStart();
  if (!trimmed) {
    return false;
  }
  if (startsWithRtlLetter(trimmed)) {
    return true;
  }
  if (/^\S+\s+\*[^*]+\*/u.test(trimmed)) {
    return true;
  }
  if (trimmed.startsWith("\u200F")) {
    return true;
  }
  if (/^```/.test(trimmed)) {
    return true;
  }
  if (/^>\s*\p{Script=Hebrew}/u.test(trimmed)) {
    return true;
  }
  if (/^[-]\s+\p{Script=Hebrew}/u.test(trimmed)) {
    return true;
  }
  if (/^\*\*\p{Script=Hebrew}/u.test(trimmed)) {
    return true;
  }
  if (/^\d+[.)]\s+\p{Script=Hebrew}/u.test(trimmed)) {
    return true;
  }
  if (/^\d+\s+\p{Script=Hebrew}/u.test(trimmed)) {
    return true;
  }
  const { rest } = splitLeadingSymbols(trimmed);
  if (rest !== trimmed) {
    return firstLineStartsWithHebrewWord(rest);
  }
  return false;
}

/** "✅ עברנו על קלוד" → "עברנו ✅ על קלוד"; any other line is returned unchanged. */
function hebrewFirstLine(line: string): string {
  const { symbols, rest } = splitLeadingSymbols(line);
  if (!symbols || !startsWithRtlLetter(rest)) {
    return line;
  }
  const word = rest.match(/^\S+/u)?.[0] ?? rest;
  const after = rest.slice(word.length).trimStart();
  return after ? `${word} ${symbols} ${after}` : `${word} ${symbols}`;
}

/**
 * Moves emoji that open the first line after its first Hebrew word, so WhatsApp starts the
 * message with a Hebrew word. Only the first line is rewritten; every other line is kept as is.
 */
export function ensureHebrewFirstLine(text: string): string {
  const lines = text.trim().split("\n");
  lines[0] = hebrewFirstLine(lines[0]);
  return lines.join("\n");
}

/** Prepends "מענה:" when an unlabelled body would otherwise open without a Hebrew word. */
function ensureUnlabelledHebrewFirst(text: string): string {
  const lines = text.split("\n");
  if (firstLineStartsWithHebrewWord(lines[0])) {
    return text;
  }
  const laterHebrew = lines
    .slice(1)
    .some((line) => startsWithRtlLetter(line.trimStart()));
  if (lines.length > 1 && laterHebrew) {
    return text;
  }
  return `${HEBREW_REPLY_WORD}:\n${text}`;
}

/** The label's Hebrew name: the name itself, or "מענה מ-{name}" for a Latin one. */
function hebrewLabelName(displayName: string): string {
  return startsWithRtlLetter(displayName)
    ? displayName
    : `${HEBREW_REPLY_WORD} מ-${displayName}`;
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

/** Formats one outbound WhatsApp message with an optional Hebrew agent label. */
export function formatWhatsAppOutbound(
  body: string,
  label?: WhatsAppOutboundLabel | null,
): string {
  const stripped = stripKnownAgentLabelPrefix(body).trim();
  const withEmojiFirst = ensureHebrewFirstLine(stripped);
  const name = label?.displayName?.trim();
  const willPrefixLabel = Boolean(name && label?.prefixLine !== false);
  const normalized = willPrefixLabel
    ? withEmojiFirst
    : ensureUnlabelledHebrewFirst(withEmojiFirst);
  if (!willPrefixLabel || !name) {
    return normalized;
  }
  return `${hebrewLabelName(name)}:\n${normalized}`.trim();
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
