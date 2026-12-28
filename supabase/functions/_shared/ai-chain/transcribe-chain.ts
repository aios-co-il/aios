// Voice-note speech-to-text on ElevenLabs Scribe first and then Gemini, never OpenAI Whisper.
// Scribe is the more accurate engine for Hebrew and costs less per minute than Whisper.
import { toBase64 } from "../workshop/image-bytes.ts";
import { scribeRequest } from "./scribe-request.ts";
import { systemGeminiKey } from "./system-keys.ts";

const SCRIBE_URL = "https://api.elevenlabs.io/v1/speech-to-text";
const GEMINI_AUDIO_MODEL = "gemini-2.5-flash";
// Gemini bills audio input by token, about 32 tokens a second.
const GEMINI_USD_PER_AUDIO_SECOND = (32 * 1.0) / 1e6;
// Voice notes are Opus, about 12 KB a second.
const OPUS_BYTES_PER_SECOND = 12 * 1024;
// Each engine gets this long, response body included, so a stalled one hands over to the next.
const ENGINE_TIMEOUT_MS = 60_000;

const LANGUAGE_NAMES: Record<string, string> = { he: "Hebrew", en: "English" };

export type Transcript = { text: string; model: string; costUsd: number };

export type TranscribeChainOptions = {
  /** ISO 639-1 language, "he" by default. */
  language?: string;
  /** Other languages the speaker may use, which only Scribe v3 takes. */
  secondaryLanguages?: Array<string>;
  /** Names Scribe should spell right, already within its limits (cleanHints). */
  keyterms?: Array<string>;
  filename?: string;
  fetchImpl?: typeof fetch;
  elevenLabsKey?: string;
  geminiKey?: () => Promise<string>;
  /** Per-engine deadline in ms (default 60 s). */
  timeoutMs?: number;
};

/** The transcript of the first engine that answers, or null when both fail. */
export async function transcribeAudio(
  audio: Blob,
  opts: TranscribeChainOptions = {},
): Promise<Transcript | null> {
  return (await scribe(audio, opts)) ?? (await gemini(audio, opts));
}

async function scribe(
  audio: Blob,
  opts: TranscribeChainOptions,
): Promise<Transcript | null> {
  const key = opts.elevenLabsKey ?? Deno.env.get("ELEVENLABS_API_KEY");
  if (!key) {
    return null;
  }
  const { form, model, usdPerHour } = scribeRequest(audio, opts);
  try {
    const r = await (opts.fetchImpl ?? fetch)(SCRIBE_URL, {
      method: "POST",
      headers: { "xi-api-key": key },
      body: form,
      signal: AbortSignal.timeout(opts.timeoutMs ?? ENGINE_TIMEOUT_MS),
    });
    if (!r.ok) {
      console.error(
        "[ai-chain] scribe",
        r.status,
        (await r.text()).slice(0, 200),
      );
      return null;
    }
    const j = await r.json();
    const text = String(j?.text ?? "").trim();
    if (!text) {
      return null;
    }
    const words: Array<{ end?: unknown }> = Array.isArray(j?.words)
      ? j.words
      : [];
    const seconds = words.reduce(
      (max, w) => Math.max(max, Number(w.end) || 0),
      0,
    );
    return {
      text,
      model,
      costUsd: +((seconds / 3600) * usdPerHour).toFixed(6),
    };
  } catch (e) {
    console.error("[ai-chain] scribe request failed", e);
    return null;
  }
}

async function gemini(
  audio: Blob,
  opts: TranscribeChainOptions,
): Promise<Transcript | null> {
  const key = await (opts.geminiKey ?? systemGeminiKey)();
  if (!key) {
    return null;
  }
  const language = [opts.language || "he", ...(opts.secondaryLanguages ?? [])]
    .map((code) => LANGUAGE_NAMES[code] ?? code)
    .join(" or ");
  const bytes = new Uint8Array(await audio.arrayBuffer());
  const body = {
    contents: [
      {
        parts: [
          {
            text: `Transcribe this ${language} audio word for word. Reply with the transcript only.`,
          },
          {
            inline_data: {
              mime_type: (audio.type || "audio/ogg").split(";")[0],
              data: toBase64(bytes),
            },
          },
        ],
      },
    ],
  };
  try {
    const r = await (opts.fetchImpl ?? fetch)(
      `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_AUDIO_MODEL}:generateContent`,
      {
        method: "POST",
        headers: { "x-goog-api-key": key, "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(opts.timeoutMs ?? ENGINE_TIMEOUT_MS),
      },
    );
    if (!r.ok) {
      console.error(
        "[ai-chain] gemini audio",
        r.status,
        (await r.text()).slice(0, 200),
      );
      return null;
    }
    const j = await r.json();
    const text = String(
      j?.candidates?.[0]?.content?.parts?.[0]?.text ?? "",
    ).trim();
    if (!text) {
      return null;
    }
    const seconds = audio.size / OPUS_BYTES_PER_SECOND;
    return {
      text,
      model: GEMINI_AUDIO_MODEL,
      costUsd: +(seconds * GEMINI_USD_PER_AUDIO_SECOND).toFixed(6),
    };
  } catch (e) {
    console.error("[ai-chain] gemini audio request failed", e);
    return null;
  }
}
