/**
 * The name the meeting bot joins with and the name it gives an unnamed meeting (AIO-575,
 * AIO-592): the assistant's name for the user who sends it. Pure, so the frontend shows the same.
 */

/** What every bot name adds after the assistant's name. */
const BOT_NAME_SUFFIX = "מתמלל ומסכם";

/** Recall's practical limit on `bot_name` (create-bot payload). */
export const RECALL_BOT_NAME_MAX_LENGTH = 100;

const BIDI_OVERRIDES = /[\u202a-\u202e\u2066-\u2069]/g;

const NAME_SUFFIX = ` · ${BOT_NAME_SUFFIX}`;

function stripControlChars(text: string): string {
  let out = "";
  for (const char of text) {
    const code = char.charCodeAt(0);
    if (code <= 0x1f || code === 0x7f) {
      continue;
    }
    out += char;
  }
  return out;
}

/** Strips unsafe characters Recall or meeting UIs mishandle; collapses whitespace. */
export function sanitizeMeetingBotAssistantName(assistantName: string): string {
  return stripControlChars(assistantName)
    .replace(BIDI_OVERRIDES, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** The participant name the bot joins with, e.g. "מיני מי · מתמלל ומסכם". */
export function meetingBotName(assistantName: string): string {
  const clean = sanitizeMeetingBotAssistantName(assistantName);
  const maxAssistant = Math.max(
    0,
    RECALL_BOT_NAME_MAX_LENGTH - NAME_SUFFIX.length,
  );
  const chars = [...clean];
  const trimmed =
    chars.length > maxAssistant ? chars.slice(0, maxAssistant).join("") : clean;
  return `${trimmed}${NAME_SUFFIX}`;
}
