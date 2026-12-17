/** Default Whisper language for Israeli recordings and meetings. */
export const WHISPER_DEFAULT_LANGUAGE = "he";

/**
 * OpenAI Whisper optional prompt (≤224 tokens) for Hebrew–English code-switched
 * speech: keeps English product terms in Latin script while Hebrew stays in Hebrew.
 */
export const WHISPER_HEBREW_CODE_SWITCH_PROMPT =
  "Hebrew–English business meeting with code-switching. Transcribe Hebrew in Hebrew script; write English words, product names, and acronyms in Latin letters as spoken.";

/** Adds the Hebrew code-switch prompt when `language` is Hebrew and none was set. */
export function withWhisperHebrewHints(
  fields: Record<string, string>,
): Record<string, string> {
  const language = fields.language ?? WHISPER_DEFAULT_LANGUAGE;
  const out = { ...fields, language };
  if (language === WHISPER_DEFAULT_LANGUAGE && !out.prompt) {
    out.prompt = WHISPER_HEBREW_CODE_SWITCH_PROMPT;
  }
  return out;
}
