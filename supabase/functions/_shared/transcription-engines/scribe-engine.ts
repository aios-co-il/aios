import {
  type DiarizedSegment,
  wordsToSegments,
} from "../openai/scribe-diarize.ts";
import { type MediaKeys, requireKey } from "../org-keys/media-keys.ts";
import { ENGINE_MODELS } from "./engines.ts";

const SCRIBE_URL = "https://api.elevenlabs.io/v1/speech-to-text";

export interface EngineRequest {
  audioUrl: string;
  hints: Array<string>;
  signal: AbortSignal;
  keys: MediaKeys;
}

/** Transcribes Hebrew audio with ElevenLabs Scribe, which reads it from the address itself. */
export async function transcribeWithScribe(
  request: EngineRequest,
): Promise<{ segments: Array<DiarizedSegment>; seconds: number }> {
  const key = requireKey(request.keys, "ElevenLabs");
  const form = new FormData();
  form.append("model_id", ENGINE_MODELS.elevenlabs);
  form.append("source_url", request.audioUrl);
  form.append("language_code", "he");
  form.append("diarize", "true");
  form.append("tag_audio_events", "false");
  for (const hint of request.hints) {
    form.append("keyterms", hint);
  }

  const response = await fetch(SCRIBE_URL, {
    method: "POST",
    headers: { "xi-api-key": key },
    body: form,
    signal: request.signal,
  });
  if (!response.ok) {
    console.error("[transcription-engine] Scribe refused", response.status);
    await response.body?.cancel();
    throw new Error(`ElevenLabs answered ${response.status}`);
  }
  const { words } = await response.json();
  const segments = wordsToSegments(Array.isArray(words) ? words : []);
  return { segments, seconds: segments.at(-1)?.end ?? 0 };
}
