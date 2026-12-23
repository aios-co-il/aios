import type { DiarizedSegment } from "../openai/scribe-diarize.ts";
import type { TranscriptLine } from "./transcript-lines.ts";

/**
 * Replaces the engine's anonymous speaker ids with the participants' real names:
 * each id takes the name that says the most words during that id's segments in
 * the meeting bot's transcript. An id with no overlap keeps its own id.
 */
export function nameSpeakers(
  segments: Array<DiarizedSegment>,
  reference: Array<TranscriptLine>,
): Array<DiarizedSegment> {
  const votes = new Map<string, Map<string, number>>();
  for (const line of reference) {
    // The reference has whole seconds, so allow one second before a segment.
    const segment = segments.find(
      (s) => line.at >= s.start - 1 && line.at < s.end,
    );
    if (!segment) {
      continue;
    }
    const names = votes.get(segment.speaker) ?? new Map<string, number>();
    const words = line.text.split(/\s+/).filter(Boolean).length;
    names.set(line.speaker, (names.get(line.speaker) ?? 0) + words);
    votes.set(segment.speaker, names);
  }

  return segments.map((segment) => {
    const names = [...(votes.get(segment.speaker) ?? [])];
    const best = names.sort((a, b) => b[1] - a[1])[0];
    return best ? { ...segment, speaker: best[0] } : segment;
  });
}
