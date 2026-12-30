// Full-length system channel ({ts}_sys_full.webm): diarize it as ONE file so
// speaker identities stay consistent across the whole meeting ("משתתף 2" in
// minute 5 is the same person in minute 80). When diarization succeeds, the
// segmented sys parts are skipped (they exist as a crash-safe fallback).
import { aiDiarizeTranscribe } from "../_shared/ai.ts";
import type { MediaKeys } from "../_shared/org-keys/media-keys.ts";
import { touchProcessing } from "./recording-status.ts";
import { resolveSpeakerNames } from "./speaker-names.ts";
import type { TimedSegment } from "./speaker-timeline.ts";

export async function diarizeSystemChannel(
  supabase: any,
  recordingId: string,
  sysFullPath: string,
  labelOverrides: Map<string, string>,
  keys: MediaKeys,
): Promise<Array<TimedSegment> | null> {
  const { data: fullBlob, error: fullErr } = await supabase.storage
    .from("recordings")
    .download(sysFullPath);
  if (fullErr || !fullBlob) {
    return null;
  }
  console.log(
    `🗣️ Diarizing system channel (${(fullBlob.size / 1024 / 1024).toFixed(1)}MB) via Scribe`,
  );
  const segs = await aiDiarizeTranscribe(fullBlob, {
    key: keys.elevenLabs,
    filename: "sys_full.webm",
  });
  if (!segs) {
    console.log(
      "🗣️ Diarization unavailable (no ELEVENLABS_API_KEY or Scribe error) — falling back to Whisper on sys parts",
    );
    return null;
  }
  const speakerOrder = new Map<string, number>();
  const diarized = segs.map((s) => {
    if (!speakerOrder.has(s.speaker)) {
      speakerOrder.set(s.speaker, speakerOrder.size + 1);
    }
    return {
      at: s.start,
      channel: `guest${speakerOrder.get(s.speaker)}`,
      text: s.text,
    };
  });
  console.log(
    `🗣️ Diarization: ${speakerOrder.size} speakers, ${segs.length} segments`,
  );
  await touchProcessing(supabase, recordingId);
  // Best-effort: read real names off sampled screen frames (Zoom/Meet
  // name labels + active-speaker highlight). Failures keep משתתף N.
  try {
    await resolveSpeakerNames(
      supabase,
      sysFullPath,
      segs,
      speakerOrder,
      labelOverrides,
      keys,
    );
  } catch (nameErr) {
    console.error("🖼️ Speaker naming failed (non-fatal):", nameErr);
  }
  return diarized;
}
