/** Default Whisper language for Israeli recordings and meetings. */
export const WHISPER_DEFAULT_LANGUAGE = "he";

/**
 * OpenAI Whisper optional prompt (≤224 tokens) for Hebrew–English code-switched
 * speech: keeps English product terms in Latin script while Hebrew stays in Hebrew.
 */
export const WHISPER_HEBREW_CODE_SWITCH_PROMPT =
  "Hebrew–English business meeting with code-switching. Transcribe Hebrew in Hebrew script; write English words, product names, and acronyms in Latin letters as spoken.";

/** aiTranscribe's options; `prompt` names words Whisper should spell right. */
export type TranscribeOptions = {
  language?: string;
  filename?: string;
  key?: string;
  prompt?: string;
  /** For Scribe and Gemini only: Whisper, the last resort, keeps `language` and `prompt`. */
  secondaryLanguages?: Array<string>;
  keyterms?: Array<string>;
};

export type WhisperFieldMap = Record<string, string> & { prompt?: string };

/** Adds the Hebrew code-switch prompt for meeting transcription when enabled. */
export function withWhisperHebrewHints(
  fields: WhisperFieldMap,
  opts?: { meetingCodeSwitch?: boolean },
): WhisperFieldMap {
  const language = fields.language ?? WHISPER_DEFAULT_LANGUAGE;
  const out: WhisperFieldMap = { ...fields, language };
  if (
    opts?.meetingCodeSwitch &&
    language === WHISPER_DEFAULT_LANGUAGE &&
    !out.prompt
  ) {
    out.prompt = WHISPER_HEBREW_CODE_SWITCH_PROMPT;
  }
  return out;
}
