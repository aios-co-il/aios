import { aiDiarizeTranscribe } from "../ai.ts";
import type { DiarizedSegment } from "../ai.ts";

/** Scribe diarization with env-configurable timeout; null on timeout or failure. */
export async function diarizeMeetingAudioWithTimeout(
  audio: Blob,
): Promise<Array<DiarizedSegment> | null> {
  const ms = Number(Deno.env.get("ELEVENLABS_SCRIBE_TIMEOUT_MS")) || 90_000;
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
