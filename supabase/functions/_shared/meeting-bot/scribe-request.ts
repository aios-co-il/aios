import { aiDiarizeTranscribe } from "../ai.ts";
import type { DiarizedSegment } from "../ai.ts";

/** Scribe diarization with env-configurable timeout; null on timeout or failure. */
export async function diarizeMeetingAudioWithTimeout(
  audio: Blob,
): Promise<Array<DiarizedSegment> | null> {
  const ms = Number(Deno.env.get("ELEVENLABS_SCRIBE_TIMEOUT_MS")) || 90_000;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timedOut = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), ms);
  });
  const segments = await Promise.race([
    aiDiarizeTranscribe(audio, { filename: "meeting.mp3" }),
    timedOut,
  ]);
  if (timer !== undefined) {
    clearTimeout(timer);
  }
  return segments;
}
