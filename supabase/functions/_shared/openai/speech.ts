import { logAiUsage, resolveOpenAIKey } from "../ai.ts";

const OPENAI_SPEECH_URL = "https://api.openai.com/v1/audio/speech";

/** OpenAI TTS voices usable for Carmen. 'shimmer'/'nova' read Hebrew well. */
export const AI_VOICES = [
  "alloy",
  "echo",
  "fable",
  "onyx",
  "nova",
  "shimmer",
  "coral",
  "sage",
] as const;

export interface AiSpeakOptions {
  voice?: string;
  model?: string;
  format?: "opus" | "mp3" | "aac" | "flac" | "wav";
  instructions?: string;
  key?: string;
  signal?: AbortSignal;
  fetchImpl?: typeof fetch;
}

/**
 * Text-to-speech (OpenAI). Returns raw audio bytes (default opus/ogg, ideal for
 * WhatsApp voice notes) or null on failure or abort.
 */
export async function aiSpeak(
  text: string,
  opts?: AiSpeakOptions,
): Promise<Uint8Array | null> {
  const key = opts?.key || (await resolveOpenAIKey());
  if (!key || !text?.trim()) {
    return null;
  }

  const fetchFn = opts?.fetchImpl ?? fetch;

  try {
    const r = await fetchFn(OPENAI_SPEECH_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: opts?.model || "gpt-4o-mini-tts",
        voice: opts?.voice || "shimmer",
        input: text.slice(0, 4000),
        response_format: opts?.format || "opus",
        // gpt-4o-mini-tts supports style steering (accent/tone/pacing)
        ...(opts?.instructions ? { instructions: opts.instructions } : {}),
      }),
      signal: opts?.signal,
    });
    if (!r.ok) {
      return null;
    }

    // gpt-4o-mini-tts ≈ $0.015/min of audio; ~1000 chars ≈ 1 spoken minute.
    logAiUsage({
      source: "aiSpeak",
      model: opts?.model || "gpt-4o-mini-tts",
      cost_usd: +((Math.min(text.length, 4000) / 1000) * 0.015).toFixed(6),
      meta: { chars: Math.min(text.length, 4000), estimated: true },
    });
    return new Uint8Array(await r.arrayBuffer());
  } catch {
    return null;
  }
}
