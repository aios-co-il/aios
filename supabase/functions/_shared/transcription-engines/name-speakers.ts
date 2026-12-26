import type { DiarizedSegment } from "../openai/scribe-diarize.ts";
import type { TranscriptLine } from "./transcript-lines.ts";

// The reference gives whole seconds and no line ends, so a line's place is estimated.
const LINE_START_OFFSET_SECONDS = 0.5;
const SECONDS_PER_WORD = 0.35;

/**
 * Replaces the engine's anonymous speaker ids with the participants' real names:
 * each id takes the name whose lines in the meeting bot's transcript overlap
 * that id's segments the longest. An id with no overlap keeps its own id.
 */
export function nameSpeakers(
  segments: Array<DiarizedSegment>,
  reference: Array<TranscriptLine>,
): Array<DiarizedSegment> {
  const votes = new Map<string, Map<string, number>>();
  for (const line of reference) {
    const start = line.at + LINE_START_OFFSET_SECONDS;
    const words = line.text.split(/\s+/).filter(Boolean).length;
    const end = start + words * SECONDS_PER_WORD;
    for (const segment of segments) {
      const overlap =
        Math.min(end, segment.end) - Math.max(start, segment.start);
      if (overlap <= 0) {
        continue;
      }
      const names = votes.get(segment.speaker) ?? new Map<string, number>();
      names.set(line.speaker, (names.get(line.speaker) ?? 0) + overlap);
      votes.set(segment.speaker, names);
    }
  }

  return segments.map((segment) => {
    const names = [...(votes.get(segment.speaker) ?? [])];
    const best = names.sort((a, b) => b[1] - a[1])[0];
    return best ? { ...segment, speaker: best[0] } : segment;
  });
}
