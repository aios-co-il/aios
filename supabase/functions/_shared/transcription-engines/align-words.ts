import type { DiarizedSegment } from "../openai/scribe-diarize.ts";
import type { TranscriptLine } from "./transcript-lines.ts";

interface PlacedWord {
  word: string;
  at: number;
  speaker: string;
}

/**
 * Gives plain text (an engine without timestamps or speakers) the times and
 * speakers of a reference transcript of the same audio. Words both transcripts
 * share anchor the text; the words between two anchors belong to the earlier one.
 * Empty when they share no word.
 */
export function placeTextOnReference(
  text: string,
  reference: Array<TranscriptLine>,
): Array<DiarizedSegment> {
  const words = text.split(/\s+/).filter(Boolean);
  const anchors = reference.flatMap((line) =>
    line.text
      .split(/\s+/)
      .filter(Boolean)
      .map((word) => ({ word, at: line.at, speaker: line.speaker })),
  );
  if (!words.length || !anchors.length) {
    return [];
  }

  const matches = matchWords(words, anchors);
  const first = matches.find((index) => index >= 0);
  if (first === undefined) {
    return [];
  }
  const segments: Array<DiarizedSegment> = [];
  let place = anchors[first];
  words.forEach((word, i) => {
    if (matches[i] >= 0) {
      place = anchors[matches[i]];
    }
    const last = segments.at(-1);
    if (last?.speaker === place.speaker) {
      last.text += ` ${word}`;
      last.end = place.at;
    } else {
      segments.push({
        start: place.at,
        end: place.at,
        speaker: place.speaker,
        text: word,
      });
    }
  });
  return segments;
}

/** For each word, the index of its match in `anchors` (longest common subsequence), or -1. */
function matchWords(
  words: Array<string>,
  anchors: Array<PlacedWord>,
): Array<number> {
  const a = words.map(comparable);
  const b = anchors.map((anchor) => comparable(anchor.word));
  const width = b.length + 1;
  const lengths = new Uint16Array((a.length + 1) * width);
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      lengths[i * width + j] =
        a[i] && a[i] === b[j]
          ? lengths[(i + 1) * width + j + 1] + 1
          : Math.max(lengths[(i + 1) * width + j], lengths[i * width + j + 1]);
    }
  }

  const matches = new Array<number>(a.length).fill(-1);
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] && a[i] === b[j]) {
      matches[i++] = j++;
    } else if (lengths[(i + 1) * width + j] >= lengths[i * width + j + 1]) {
      i++;
    } else {
      j++;
    }
  }
  return matches;
}

/** A word without punctuation, in lower case. */
function comparable(word: string): string {
  return word.replace(/[^\p{L}\p{N}]/gu, "").toLowerCase();
}
