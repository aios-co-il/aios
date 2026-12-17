/**
 * The name the meeting bot joins with and the name it gives an unnamed meeting (AIO-575,
 * AIO-592): the assistant's name for the user who sends it. Pure, so the frontend shows the same.
 */

import { DEFAULT_ASSISTANT_NAME } from "../carmen/assistant-name.ts";
import { defaultBotTopic, type MeetingPlatform } from "../meeting-url.ts";

/** What every bot name adds after the assistant's name. */
const BOT_NAME_SUFFIX = "מתמלל ומסכם";

/** Recall's practical limit on `bot_name` (create-bot payload). */
export const RECALL_BOT_NAME_MAX_LENGTH = 100;

const BIDI_OVERRIDES = /[\u202a-\u202e\u2066-\u2069]/g;
/** Invisible chars Recall mishandles; ZWJ (U+200D) is kept for emoji sequences. */
const INVISIBLE_CHARS = /[\u200b\u200c\u200e\u200f\u061c\ufeff]/g;
const COMBINING_MARK = /\p{M}/u;

const NAME_SUFFIX = ` · ${BOT_NAME_SUFFIX}`;

type GraphemeSegmenter = {
  segment: (input: string) => Iterable<{ segment: string }>;
};

let graphemeSegmenter: GraphemeSegmenter | undefined;

function graphemeSegmenterForHebrew(): GraphemeSegmenter {
  const intl = Intl as typeof Intl & {
    Segmenter?: new (
      locales: string,
      options: { granularity: "grapheme" },
    ) => GraphemeSegmenter;
  };
  if (intl.Segmenter) {
    return new intl.Segmenter("he", { granularity: "grapheme" });
  }
  return {
    segment: (input: string) => [...input].map((segment) => ({ segment })),
  };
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

function codeUnitLimit(text: string, maxCodeUnits: number): string {
  const units = [...text];
  return units.length > maxCodeUnits
    ? units.slice(0, maxCodeUnits).join("")
    : text;
}

function stripExcessCombiningMarks(text: string, maxCodeUnits: number): string {
  let units = [...text];
  while (units.length > maxCodeUnits && units.length > 0) {
    const last = units[units.length - 1] ?? "";
    if (COMBINING_MARK.test(last)) {
      units.pop();
      continue;
    }
    break;
  }
  if (units.length > maxCodeUnits) {
    units = units.slice(0, maxCodeUnits);
  }
  return units.join("");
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

function trimAssistantForBotName(label: string, maxAssistant: number): string {
  let trimmed = graphemeLimit(label, maxAssistant);
  trimmed = stripExcessCombiningMarks(trimmed, maxAssistant);
  trimmed = codeUnitLimit(trimmed, maxAssistant);
  return trimmed;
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

/** Default meeting topic after dispatch sanitization (same label as handler + finalize). */
export function defaultMeetingBotTopic(
  platform: MeetingPlatform,
  assistantName: string,
): string {
  return defaultBotTopic(platform, meetingBotAssistantLabel(assistantName));
}

/** True when the bot assigned the topic from an unnamed meeting (dispatch + finalize). */
export function isAutoMeetingBotTopic(
  topic: string,
  platform: MeetingPlatform,
  assistantName: string,
): boolean {
  return [meetingBotAssistantLabel(assistantName), DEFAULT_ASSISTANT_NAME].some(
    (name) => topic === defaultBotTopic(platform, name),
  );
}

/** The participant name the bot joins with, e.g. "מיני מי · מתמלל ומסכם". */
export function meetingBotName(assistantName: string): string {
  const label = meetingBotAssistantLabel(assistantName);
  const maxAssistant = Math.max(
    0,
    RECALL_BOT_NAME_MAX_LENGTH - NAME_SUFFIX.length,
  );
  const trimmed = trimAssistantForBotName(label, maxAssistant);
  const name = `${trimmed}${NAME_SUFFIX}`;
  if (name.length <= RECALL_BOT_NAME_MAX_LENGTH) {
    return name;
  }
  const shorter = trimAssistantForBotName(
    label,
    Math.max(0, RECALL_BOT_NAME_MAX_LENGTH - NAME_SUFFIX.length),
  );
  return `${shorter}${NAME_SUFFIX}`.slice(0, RECALL_BOT_NAME_MAX_LENGTH);
}
