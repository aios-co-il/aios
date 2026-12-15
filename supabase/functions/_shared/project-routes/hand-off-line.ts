/**
 * The line Carmen says once a project has the message, and how the app chat recognizes it: there
 * the line becomes "<symbol> <label> עונה…" until the project's answer arrives (aios#1624).
 * Imported by the app too, so it holds no Deno-only code.
 */
import { DEFAULT_PROJECT_EMOJI } from "./prefix.ts";

/** The project a chat line speaks for: its label and symbol. */
export type ProjectVoice = { label: string; emoji: string };

/** The symbol shown for a project, the default when its route has none. */
export function projectEmoji(emoji: string | null | undefined): string {
  return emoji?.trim() || DEFAULT_PROJECT_EMOJI;
}

/** What Carmen says once the project received the message. */
export function sentLine(label: string, emoji: string | null): string {
  return `${projectEmoji(emoji)} העברתי ל-${label} ✅ התשובה תגיע לכאן.`;
}

/** Lines saved before the symbol was added open with the words alone. */
const SENT_LINE = /^(?:(\S+) )?העברתי ל-(.+) ✅ התשובה תגיע לכאן\.$/u;

/** The project a sent line names, or null for any other text. */
export function sentLineProject(
  text: string | null | undefined,
): ProjectVoice | null {
  const match = text?.trim().match(SENT_LINE);
  return match ? { emoji: projectEmoji(match[1]), label: match[2] } : null;
}
