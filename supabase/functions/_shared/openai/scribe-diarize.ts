import { logAiUsage } from "../ai.ts";
import { logScribeFailure, logScribeHttpError } from "../fetch-error-log.ts";

// Scribe v2 API price per audio hour (elevenlabs.io/pricing/api).
const SCRIBE_USD_PER_HOUR = 0.2;

export interface DiarizedSegment {
  start: number;
  end: number;
  speaker: string;
  text: string;
}

/**
 * Logs one Scribe call to ai_usage_log. Scribe bills per audio second, and the
 * last word's end time is the closest measure of the audio length we get back.
 */
function logScribeUsage(bytes: number, words: Array<{ end?: unknown }>): void {
  const seconds = words.reduce(
    (max, w) => Math.max(max, Number(w.end) || 0),
    0,
  );
  logAiUsage({
    source: "aiDiarizeTranscribe",
    model: "scribe_v2",
    cost_usd: +((seconds / 3600) * SCRIBE_USD_PER_HOUR).toFixed(6),
    meta: { bytes, seconds: Math.round(seconds), estimated: true },
  });
}

/** ElevenLabs Scribe v2 diarization; null when the key is missing or the request fails. */
export async function aiDiarizeTranscribe(
  audio: Blob,
  opts?: {
    filename?: string;
    signal?: AbortSignal;
    /** The key to run on; AIOS's when not given, none when null. */
    key?: string | null;
  },
): Promise<Array<DiarizedSegment> | null> {
  const key =
    opts?.key === undefined ? Deno.env.get("ELEVENLABS_API_KEY") : opts.key;
  // prettier-ignore
  if (!key) { return null; }
  try {
    const form = new FormData();
    form.append("file", audio, opts?.filename || "audio.webm");
    form.append("model_id", "scribe_v2");
    form.append("diarize", "true");
    const r = await fetch("https://api.elevenlabs.io/v1/speech-to-text", {
      method: "POST",
      headers: { "xi-api-key": key },
      body: form,
      ...(opts?.signal ? { signal: opts.signal } : {}),
    });
    if (!r.ok) {
      await r.text();
      logScribeHttpError(r.status);
      return null;
    }
    const j = await r.json();
    // deno-lint-ignore no-explicit-any
    const words: Array<any> = Array.isArray(j?.words) ? j.words : [];
    const segments = wordsToSegments(words);
    logScribeUsage(audio.size, words);
    return segments.length > 0 ? segments : null;
  } catch (e) {
    logScribeFailure(e);
    return null;
  }
}

/** Joins Scribe's words into one segment per speaker turn. */
export function wordsToSegments(
  // deno-lint-ignore no-explicit-any
  words: Array<any>,
): Array<DiarizedSegment> {
  const segments: Array<DiarizedSegment> = [];
  let current: DiarizedSegment | null = null;
  for (const w of words) {
    if (w?.type === "audio_event") {
      continue;
    }
    const text = String(w?.text ?? "");
    if (!text) {
      continue;
    }
    const speaker = String(w?.speaker_id ?? "speaker_0");
    if (current && current.speaker === speaker) {
      current.text += text;
      current.end = Number(w?.end) || current.end;
    } else {
      if (current) {
        segments.push(current);
      }
      current = {
        start: Number(w?.start) || 0,
        end: Number(w?.end) || 0,
        speaker,
        text,
      };
    }
  }
  if (current) {
    segments.push(current);
  }
  return segments
    .map((s) => ({ ...s, text: s.text.trim() }))
    .filter((s) => s.text);
}
