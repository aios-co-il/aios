/**
 * The line Carmen says once a project has the message, and how the app chat recognizes it: there
 * the line becomes "אני בודקת את זה" until the project's answer arrives (aios#1624).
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

/** What the app gets once a member's own Claude has the message (route-run-to-org-claude.ts). */
export function ownClaudeSentLine(label: string): string {
  return `העברתי ל${label} ⏳ התשובה תופיע כאן.`;
}

const OWN_CLAUDE_LINE = /^העברתי ל(.+) ⏳ התשובה תופיע כאן\.$/u;

/**
 * The stream event that tells the app a Claude has the message, sent before the line. An app
 * that knows it shows the assistant at work, whatever the line's words are; an older one reads
 * the line.
 */
export type HandOffEvent = {
  type: "handoff";
  label: string;
  /** The member's own Claude, not one of the owner's projects. */
  own: boolean;
};

/** The turns without her hand-off lines, so a model does not learn to write them itself. A user who quotes one keeps the turn. */
export function withoutSentLines<T extends { role: string; content: string }>(
  turns: ReadonlyArray<T>,
): Array<T> {
  return turns.filter(
    (turn) => turn.role !== "assistant" || !sentLineProject(turn.content),
  );
}

/**
 * The project a sent line names, or null for any other text. The line may close a longer
 * answer: words the fast lane showed before the hand-off are saved with it.
 */
export function sentLineProject(
  text: string | null | undefined,
): ProjectVoice | null {
  const trimmed = text?.trim().split("\n\n").at(-1)?.trim() ?? "";
  const own = trimmed.match(OWN_CLAUDE_LINE);
  if (own) {
    return { emoji: DEFAULT_PROJECT_EMOJI, label: own[1] };
  }
  const legacy = trimmed.match(SENT_LINE_LEGACY);
  if (legacy) {
    return { emoji: projectEmoji(legacy[1]), label: legacy[2] };
  }
  const match = trimmed.match(SENT_LINE);
  return match
    ? { emoji: projectEmoji(match[2]), label: match[1].trim() }
    : null;
}
