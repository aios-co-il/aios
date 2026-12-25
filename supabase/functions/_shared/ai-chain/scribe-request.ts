import type { TranscribeChainOptions } from "./transcribe-chain.ts";

// ElevenLabs Scribe's API price per audio hour, v2 and v3 alike, and what keyterms add
// (elevenlabs.io/pricing/api).
const SCRIBE_USD_PER_HOUR = 0.2;
const KEYTERMS_USD_PER_HOUR = 0.05;

/** The form Scribe gets, with the model it names and that model's price. */
export function scribeRequest(
  audio: Blob,
  opts: TranscribeChainOptions,
): { form: FormData; model: string; usdPerHour: number } {
  const secondary = opts.secondaryLanguages ?? [];
  const keyterms = opts.keyterms ?? [];
  const model = secondary.length ? "scribe_v3" : "scribe_v2";

  const form = new FormData();
  form.append("file", audio, opts.filename || "audio.ogg");
  form.append("model_id", model);
  form.append("language_code", opts.language || "he");
  form.append("tag_audio_events", "false");
  for (const language of secondary) {
    form.append("secondary_language_codes", language);
  }
  for (const term of keyterms) {
    form.append("keyterms", term);
  }

  const usdPerHour =
    SCRIBE_USD_PER_HOUR + (keyterms.length ? KEYTERMS_USD_PER_HOUR : 0);
  return { form, model, usdPerHour };
}
