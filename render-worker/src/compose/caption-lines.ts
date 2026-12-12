/** Karaoke caption lines: framed words (captions.ts) grouped into short lines. */
import type { FramedWord } from "./types.ts";

const MAX_WORDS = 5;
const MAX_GAP_S = 0.5;
const HOLD_S = 0.4;

/**
 * Groups framed words into short caption lines: at most five words, a new line after a
 * pause or a sentence end. A line holds on screen briefly after its last word.
 */
export function captionChunks(
  words: Array<FramedWord>,
  fps: number,
  endFrame = Infinity,
) {
  const sorted = [...words]
    .filter((w) => w.startFrame < endFrame)
    .sort((a, b) => a.startFrame - b.startFrame);
  const chunks: Array<Array<FramedWord>> = [];
  let current: Array<FramedWord> = [];
  function flush() {
    if (current.length) {
      chunks.push(current);
    }
    current = [];
  }
  for (const word of sorted) {
    const last = current[current.length - 1];
    if (
      last &&
      (current.length >= MAX_WORDS ||
        word.startFrame - last.endFrame > MAX_GAP_S * fps ||
        /[.!?,:;]$/.test(last.text))
    ) {
      flush();
    }
    current.push(word);
  }
  flush();
  return chunks.map((list, index) => {
    const startFrame = list[0].startFrame;
    const next = chunks[index + 1]?.[0]?.startFrame ?? Infinity;
    const lastEnd = list[list.length - 1].endFrame;
    const end = Math.min(next, lastEnd + Math.round(HOLD_S * fps), endFrame);
    return {
      startFrame,
      endFrame: Math.max(startFrame + 1, end),
      words: list,
    };
  });
}
