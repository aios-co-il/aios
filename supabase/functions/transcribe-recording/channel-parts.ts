// ── Channel-aware segmented transcription ─────────────────────────────
// Parts follow the extension's naming convention:
//   {tenant}/{ts}_mic_partN.webm  → the recording user's microphone
//   {tenant}/{ts}_sys_partN.webm  → system/tab audio (other participants)
//   {tenant}/{ts}_audio_partN.webm → legacy mixed channel (no speakers)
// Each channel's parts are consecutive slices of the same timeline; Whisper's
// verbose_json gives per-segment timings which we shift by the cumulative
// duration of earlier parts, then interleave channels into a speaker timeline.
import type { MediaKeys } from "../_shared/org-keys/media-keys.ts";
import { groupChannels, transcribeParts } from "./part-transcripts.ts";
import { touchProcessing } from "./recording-status.ts";
import {
  buildTimeline,
  speakerLines,
  type TimedSegment,
} from "./speaker-timeline.ts";
import { diarizeSystemChannel } from "./sys-diarization.ts";

export async function transcribeChannelParts(
  supabase: any,
  recordingId: string,
  paths: Array<string>,
  keys: MediaKeys,
): Promise<string> {
  const sysFullPath = paths.find((p) => /_sys_full\.\w+$/.test(p));
  const labelOverrides = new Map<string, string>();
  let diarized: Array<TimedSegment> | null = null;
  if (sysFullPath) {
    diarized = await diarizeSystemChannel(
      supabase,
      recordingId,
      sysFullPath,
      labelOverrides,
      keys,
    );
  }

  const channels = groupChannels(paths, sysFullPath, !!diarized);
  const results = await transcribeParts(supabase, channels, keys);
  await touchProcessing(supabase, recordingId);

  const timeline = buildTimeline(channels, results, diarized);
  if (timeline.length === 0) {
    throw new Error("Whisper returned empty transcription");
  }
  timeline.sort((a, b) => a.at - b.at);

  // Single mixed channel → plain transcript (legacy behavior, no fake speakers).
  const hasSpeakers = channels.has("mic") || channels.has("sys") || !!diarized;
  if (!hasSpeakers) {
    return timeline.map((s) => s.text).join(" ");
  }
  return speakerLines(timeline, labelOverrides);
}
