/**
 * The name the meeting bot joins with and the name it gives an unnamed meeting (AIO-575,
 * AIO-592): the assistant's name for the user who sends it. Pure, so the frontend shows the same.
 */

import { DEFAULT_ASSISTANT_NAME } from "../carmen/assistant-name.ts";

/** What every bot name adds after the assistant's name. */
const BOT_NAME_SUFFIX = "מתמלל ומסכם";

/** Recall's practical limit on `bot_name` (create-bot payload). */
export const RECALL_BOT_NAME_MAX_LENGTH = 100;

const BIDI_OVERRIDES = /[\u202a-\u202e\u2066-\u2069]/g;
const INVISIBLE_CHARS = /[\u200b-\u200d\u200e\u200f\u061c\ufeff]/g;

const NAME_SUFFIX = ` · ${BOT_NAME_SUFFIX}`;

type GraphemeSegmenter = {
  segment: (input: string) => Iterable<{ segment: string }>;
};

let graphemeSegmenter: GraphemeSegmenter | undefined;

function graphemeSegmenterForHebrew(): GraphemeSegmenter {
  const ctor = (
    Intl as typeof Intl & {
      Segmenter: new (
        locales: string,
        options: { granularity: "grapheme" },
      ) => GraphemeSegmenter;
    }
  ).Segmenter;
  return new ctor("he", { granularity: "grapheme" });
}

function stripControlChars(text: string): string {
  let out = "";
  for (const char of text) {
    const code = char.charCodeAt(0);
    if (code <= 0x1f || code === 0x7f) {
      continue;
    }
    if (code >= 0x80 && code <= 0x9f) {
      continue;
    }
    out += char;
  }
  return out;
}

function graphemeLimit(text: string, maxGraphemes: number): string {
  if (maxGraphemes <= 0) {
    return "";
  }
  graphemeSegmenter ??= graphemeSegmenterForHebrew();
  const graphemes: Array<string> = [];
  for (const part of graphemeSegmenter.segment(text)) {
    graphemes.push(part.segment);
    if (graphemes.length >= maxGraphemes) {
      break;
    }
  }
  return graphemes.join("");
}

/** Strips unsafe characters Recall or meeting UIs mishandle; collapses whitespace. */
export function sanitizeMeetingBotAssistantName(assistantName: string): string {
  return stripControlChars(assistantName)
    .replace(BIDI_OVERRIDES, "")
    .replace(INVISIBLE_CHARS, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Sanitized assistant label for bot name and default meeting topic; falls back to Carmen. */
export function meetingBotAssistantLabel(assistantName: string): string {
  const clean = sanitizeMeetingBotAssistantName(assistantName);
  return clean || DEFAULT_ASSISTANT_NAME;
}

/** The participant name the bot joins with, e.g. "מיני מי · מתמלל ומסכם". */
export function meetingBotName(assistantName: string): string {
  const label = meetingBotAssistantLabel(assistantName);
  const maxAssistant = Math.max(
    0,
    RECALL_BOT_NAME_MAX_LENGTH - NAME_SUFFIX.length,
  );
  const trimmed = graphemeLimit(label, maxAssistant);
  return `${trimmed}${NAME_SUFFIX}`;
}
