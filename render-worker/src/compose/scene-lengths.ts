import { probe } from "../ffmpeg.ts";
import { wordsFromAlignment } from "./captions.ts";
import type { Span, Timeline } from "./types.ts";

/** Seconds of quiet after a scene's voice before the cut. */
const TAIL_S = 0.5;

/**
 * Seconds each scene lasts. Speech is never cut: a scene runs as long as its voice (plus a short
 * tail) or its lip-synced clip, and a narration longer than the scenes holds the last one. Also
 * returns when someone speaks ([start, end] seconds), for the trailer mix's music bed.
 */
export async function sceneLengths(timeline: Timeline) {
  /** Returns a media file's length in seconds, or 0 when there is none. */
  async function seconds(file: string | null) {
    return file ? (await probe(file).catch(() => null))?.duration || 0 : 0;
  }
  const lengths: Array<number> = [];
  const spoken: Array<number> = [];
  for (const scene of timeline.scenes) {
    const voiceS = await seconds(scene.voicePath);
    const clipS = scene.lipsync ? await seconds(scene.clipPath) : 0;
    lengths.push(Math.max(scene.durationS, voiceS && voiceS + TAIL_S, clipS));
    spoken.push(Math.max(voiceS, clipS));
  }
  const narrationS = await seconds(timeline.narrationPath);
  const total = lengths.reduce((sum, length) => sum + length, 0);
  if (narrationS && narrationS + TAIL_S > total) {
    lengths[lengths.length - 1] += narrationS + TAIL_S - total;
  }
  const words = wordsFromAlignment(timeline.narrationAlignment);
  const spans: Array<Span> = words.length
    ? words.map((word): Span => [word.start, word.end])
    : narrationS
      ? [[0, narrationS]]
      : [];
  let at = 0;
  for (const [index, length] of lengths.entries()) {
    if (spoken[index]) {
      spans.push([at, at + spoken[index]]);
    }
    at += length;
  }
  return { lengths, spans };
}
