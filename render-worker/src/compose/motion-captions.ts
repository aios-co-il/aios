/**
 * Motion-graphic captions ("kinetic typography") for the Workshop film: the narration's words in
 * phrases of two to four, at most two lines, each word entering as it is spoken. One word of a
 * phrase is its key word (a number, the brand, a word of the scene's title, an emphatic word),
 * drawn larger in the accent colour. workshop-motion-captions.tsx (workers/creative-video/
 * remotion) draws them; the karaoke lines of captions.ts stay available for older films.
 */
import { phrasesOf } from "./motion-clauses.ts";
import { phraseLines } from "./motion-phrases.ts";
import { isLtrWord, keyScore, wordsOf } from "./motion-words.ts";

import type { FramedWord } from "./types.ts";

export { displayWord, isLtrWord, keyScore, wordsOf } from "./motion-words.ts";

/** The film's caption style: karaoke only when asked for (payload.video.caption_style). */
export const captionStyleOf = (value: unknown) =>
  value === "karaoke" ? "karaoke" : "motion";

/** A phrase stays a moment after its last word. */
const HOLD_S = 0.35;

/** Characters per caption line before a phrase takes two lines, by frame shape. */
const LINE_CHARS: Record<string, number> = {
  "9:16": 15,
  "4:5": 18,
  "1:1": 17,
  "16:9": 30,
};
export const lineCharsFor = (aspect: string) =>
  LINE_CHARS[aspect] ?? LINE_CHARS["9:16"];

/** A key word is drawn this much larger (workshop-layout.ts KEY_SCALE). */
const KEY_WIDTH = 1.3;

/**
 * Framed words ({ text, startFrame, endFrame }) as motion captions: phrases of two to four words
 * that never span a sentence end, a pause or a scene cut (`breaks`, the scenes' start frames).
 * Each phrase lasts from its first word until the next phrase (or a short hold after its last
 * word) and marks at most one key word, the strongest by keyScore. Words carry their line
 * (0 or 1), `key` and `ltr` (see isLtrWord).
 *
 * `scenes` ([{ startFrame, title }]) gives each word its scene's title for keyScore.
 */
export function motionCaptions(
  words: Array<FramedWord>,
  {
    fps,
    endFrame = Infinity,
    breaks = [],
    scenes = [],
    brand = "",
    maxLineChars = LINE_CHARS["9:16"],
  }: {
    fps: number;
    endFrame?: number;
    breaks?: Array<number>;
    scenes?: Array<{ startFrame: number; title: unknown }>;
    brand?: string;
    maxLineChars?: number;
  },
) {
  const titles = [...scenes]
    .sort((a, b) => a.startFrame - b.startFrame)
    .map((scene) => ({
      startFrame: scene.startFrame,
      words: wordsOf(scene.title),
    }));
  const brandWords = wordsOf(brand);
  const titleAt = (frame: number) =>
    titles.filter((scene) => scene.startFrame <= frame).at(-1)?.words ?? [];
  const sorted = [...words]
    .filter((w) => w.startFrame < endFrame)
    .sort((a, b) => a.startFrame - b.startFrame);
  const phrases = phrasesOf(sorted, {
    cuts: [...breaks].sort((a, b) => a - b),
    fps,
  });
  return phrases.map((list, index) => {
    const startFrame = list[0].startFrame;
    const next = phrases[index + 1]?.[0]?.startFrame ?? Infinity;
    const lastEnd = list[list.length - 1].endFrame;
    const end = Math.min(next, lastEnd + Math.round(HOLD_S * fps), endFrame);
    const title = titleAt(startFrame);
    let key = -1;
    let keyBest = 0;
    for (const [i, word] of list.entries()) {
      const score = keyScore(word.shown, { title, brand: brandWords });
      if (score > keyBest) {
        keyBest = score;
        key = i;
      }
    }
    const lines = phraseLines(
      list.map(
        (word, i) => [...word.shown].length * (i === key ? KEY_WIDTH : 1),
      ),
      maxLineChars,
    );
    return {
      startFrame,
      endFrame: Math.max(startFrame + 1, end),
      words: list.map((word, i) => ({
        text: word.shown.slice(0, 40),
        startFrame: word.startFrame,
        endFrame: word.endFrame,
        line: lines[i],
        ...(i === key ? { key: true } : {}),
        ...(isLtrWord(word.shown) ? { ltr: true } : {}),
      })),
    };
  });
}
