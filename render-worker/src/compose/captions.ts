/**
 * Word timings for karaoke captions, from an ElevenLabs alignment or a word list
 * (caption-lines.ts groups them into lines).
 */
import type { FramedWord, TimedWord } from "./types.ts";

const num = (value: unknown) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
};

/**
 * Words with start/end seconds. Accepts the `/with-timestamps` character alignment
 * ({ characters, character_start_times_seconds, character_end_times_seconds }) or a
 * Scribe-style list ({ words: [{ text|word, start, end }] }). Returns [] for anything else.
 */
export function wordsFromAlignment(alignment: unknown): Array<TimedWord> {
  if (!alignment || typeof alignment !== "object") {
    return [];
  }
  const listed: unknown = Reflect.get(alignment, "words");
  if (Array.isArray(listed)) {
    const entries: Array<AlignmentWord | null | undefined> = listed;
    return entries
      .map((word) => ({
        text: String(word?.text ?? word?.word ?? "").trim(),
        start: num(word?.start ?? word?.start_s),
        end: num(word?.end ?? word?.end_s),
      }))
      .flatMap(({ text, start, end }) =>
        text && start !== null && end !== null
          ? [{ text, start, end: Math.max(start, end) }]
          : [],
      );
  }
  const chars: unknown = Reflect.get(alignment, "characters");
  const starts: unknown = Reflect.get(
    alignment,
    "character_start_times_seconds",
  );
  const ends: unknown = Reflect.get(alignment, "character_end_times_seconds");
  if (!Array.isArray(chars) || !Array.isArray(starts) || !Array.isArray(ends)) {
    return [];
  }
  const words: Array<TimedWord> = [];
  let current: TimedWord | null = null;
  for (let i = 0; i < chars.length; i++) {
    const ch = String(chars[i] ?? "");
    const start = num(starts[i]);
    const end = num(ends[i]);
    if (/^\s*$/.test(ch) || start === null || end === null) {
      if (current) {
        words.push(current);
      }
      current = null;
      continue;
    }
    if (!current) {
      current = { text: ch, start, end };
    } else {
      current.text += ch;
      current.end = Math.max(current.end, end);
    }
  }
  if (current) {
    words.push(current);
  }
  return words;
}

/** Seconds to film frames, shifted by `offsetFrames` (a scene voice starts at its scene). */
export const wordsToFrames = (
  words: Array<TimedWord>,
  fps: number,
  offsetFrames = 0,
): Array<FramedWord> =>
  words.map((word) => {
    const startFrame = offsetFrames + Math.round(word.start * fps);
    return {
      text: word.text.slice(0, 40),
      startFrame,
      endFrame: Math.max(
        startFrame + 1,
        offsetFrames + Math.round(word.end * fps),
      ),
    };
  });

/**
 * Captions for a line we know but have no word timings for (a talking clip speaks it): the words
 * share the span by length, so each shows roughly while it is said.
 */
export function spreadWords(
  text: unknown,
  startFrame: number,
  endFrame: number,
): Array<FramedWord> {
  const words = String(text ?? "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 60);
  const span = endFrame - startFrame;
  if (!words.length || span < words.length) {
    return [];
  }
  const total = words.reduce((sum, word) => sum + word.length + 1, 0);
  let at = startFrame;
  return words.map((word) => {
    const length = Math.max(1, Math.round((span * (word.length + 1)) / total));
    const framed = {
      text: word.slice(0, 40),
      startFrame: at,
      endFrame: Math.min(endFrame, at + length),
    };
    at = framed.endFrame;
    return framed;
  });
}

/** One word of a Scribe-style list; each field may be missing or of another type. */
interface AlignmentWord {
  text?: unknown;
  word?: unknown;
  start?: unknown;
  start_s?: unknown;
  end?: unknown;
  end_s?: unknown;
}
