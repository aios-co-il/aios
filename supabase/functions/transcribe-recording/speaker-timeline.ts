// Interleaves per-channel Whisper segments into one speaker timeline and
// writes it as `[mm:ss] speaker: text` lines.
import { formatClock } from "./diarized-transcript.ts";
import type { PartResult } from "./part-transcripts.ts";

export type TimedSegment = { at: number; channel: string; text: string };

const CHANNEL_LABELS: Record<string, string> = { mic: "מקליט", sys: "משתתפים" };

function channelLabel(channel: string): string {
  if (CHANNEL_LABELS[channel]) {
    return CHANNEL_LABELS[channel];
  }
  const guest = channel.match(/^guest(\d+)$/);
  if (guest) {
    return `משתתף ${guest[1]}`;
  }
  return channel;
}

/** Shifts each part's segments by the cumulative duration of earlier parts. */
export function buildTimeline(
  channels: Map<string, unknown>,
  results: Array<PartResult>,
  diarized: Array<TimedSegment> | null,
): Array<TimedSegment> {
  const timeline: Array<TimedSegment> = diarized ? [...diarized] : [];
  for (const channel of channels.keys()) {
    const parts = results
      .filter((r) => r.channel === channel)
      .sort((a, b) => a.part - b.part);
    let offset = 0;
    for (const p of parts) {
      for (const seg of p.segments) {
        timeline.push({ at: offset + seg.start, channel, text: seg.text });
      }
      offset += p.duration;
    }
  }
  return timeline;
}

/** Coalesces consecutive same-speaker segments into one line. */
export function speakerLines(
  timeline: Array<TimedSegment>,
  labelOverrides: Map<string, string>,
): string {
  const lines: Array<string> = [];
  let current: { at: number; channel: string; texts: Array<string> } | null =
    null;
  for (const seg of timeline) {
    if (current && current.channel === seg.channel) {
      current.texts.push(seg.text);
    } else {
      if (current) {
        lines.push(
          `[${formatClock(current.at)}] ${labelOverrides.get(current.channel) ?? channelLabel(current.channel)}: ${current.texts.join(" ")}`,
        );
      }
      current = { at: seg.at, channel: seg.channel, texts: [seg.text] };
    }
  }
  if (current) {
    lines.push(
      `[${formatClock(current.at)}] ${labelOverrides.get(current.channel) ?? channelLabel(current.channel)}: ${current.texts.join(" ")}`,
    );
  }
  return lines.join("\n");
}
