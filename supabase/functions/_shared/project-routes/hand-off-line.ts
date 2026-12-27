/**
 * The line Carmen says once a project has the message, and how the app chat recognizes it: there
 * the line becomes "<symbol> <label> עונה…" until the project's answer arrives (aios#1624).
 * Imported by the app too, so it holds no Deno-only code.
 */
import { DEFAULT_PROJECT_EMOJI } from "./prefix.ts";

/** The project a chat line speaks for: its label and symbol. */
export type ProjectVoice = { label: string; emoji: string };

/** The symbol shown for a project; empty when its route has none. */
export function projectEmoji(emoji: string | null | undefined): string {
  return emoji?.trim() || DEFAULT_PROJECT_EMOJI;
}

/**
 * What a WhatsApp chat is told once the project has the message: no hand-off and no route, the
 * project answers in its own name (the app hides the sent line instead).
 */
export const CHECKING_LINE = "רגע, בודקת.";

/** What Carmen says once the project received the message. */
export function sentLine(label: string, emoji: string | null): string {
  const symbol = projectEmoji(emoji);
  return `העברתי ל-${label}${symbol ? ` ${symbol}` : ""} התשובה תגיע לכאן.`;
}

/** The sent line: the words first, the project's symbol after its label. */
const SENT_LINE =
  /^העברתי ל-(.+?)(?: ([^\p{L}\p{N}\s]\S*))?\s+התשובה תגיע לכאן\.$/u;

/** Lines saved earlier: an optional leading symbol, and ✅ after the label. */
const SENT_LINE_LEGACY = /^(?:(\S+) )?העברתי ל-(.+) ✅ התשובה תגיע לכאן\.$/u;

/** The project a sent line names, or null for any other text. */
export function sentLineProject(
  text: string | null | undefined,
): ProjectVoice | null {
  const trimmed = text?.trim() ?? "";
  const legacy = trimmed.match(SENT_LINE_LEGACY);
  if (legacy) {
    return { emoji: projectEmoji(legacy[1]), label: legacy[2] };
  }
  const match = trimmed.match(SENT_LINE);
  return match
    ? { emoji: projectEmoji(match[2]), label: match[1].trim() }
    : null;
}
