import { aiDiarizeTranscribe } from "../ai.ts";
import type { DiarizedSegment } from "../ai.ts";

const SCRIBE_TIMEOUT_DEFAULT_MS = 90_000;
const SCRIBE_TIMEOUT_MIN_MS = 5_000;
const SCRIBE_TIMEOUT_MAX_MS = 300_000;

/** Clamped `ELEVENLABS_SCRIBE_TIMEOUT_MS` (5s–300s; default 90s). */
export function meetingBotScribeTimeoutMs(): number {
  const raw = Number(Deno.env.get("ELEVENLABS_SCRIBE_TIMEOUT_MS"));
  const ms = Number.isFinite(raw) && raw > 0 ? raw : SCRIBE_TIMEOUT_DEFAULT_MS;
  return Math.min(SCRIBE_TIMEOUT_MAX_MS, Math.max(SCRIBE_TIMEOUT_MIN_MS, ms));
}

/** Scribe diarization with env-configurable timeout; null on timeout or failure. */
export async function diarizeMeetingAudioWithTimeout(
  audio: Blob,
): Promise<Array<DiarizedSegment> | null> {
  const ms = meetingBotScribeTimeoutMs();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await aiDiarizeTranscribe(audio, {
      filename: "meeting.mp3",
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}
