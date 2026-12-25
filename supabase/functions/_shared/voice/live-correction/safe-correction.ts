import { spokenNumbers } from "./spoken-numbers.ts";

const MAX_GROWTH = 1.5;
const MIN_SHRINK = 0.6;
// Room for a short text whose one name is longer or shorter than what was heard.
const LENGTH_SLACK = 40;
// One fixed name changes most of a short text, and little of a long one.
const SHORT_TEXT_WORDS = 6;
const MIN_LIKENESS_SHORT = 0.3;
const MIN_LIKENESS_LONG = 0.6;

/**
 * Whether the model's text is still what the person said: the same numbers in the same order,
 * about the same length and mostly the same letters. A summary, an answer or a list of names
 * is not.
 */
export function isSafeCorrection(heard: string, corrected: string): boolean {
  if (!corrected) {
    return false;
  }
  const minLikeness =
    heard.split(/\s+/).length < SHORT_TEXT_WORDS
      ? MIN_LIKENESS_SHORT
      : MIN_LIKENESS_LONG;
  return (
    spokenNumbers(heard) === spokenNumbers(corrected) &&
    corrected.length <= heard.length * MAX_GROWTH + LENGTH_SLACK &&
    corrected.length >= heard.length * MIN_SHRINK - LENGTH_SLACK &&
    likeness(heard, corrected) >= minLikeness
  );
}

/** How alike two texts sound on paper, 0 to 1: the share of letter pairs they have in common. */
function likeness(a: string, b: string): number {
  const left = letterPairs(a);
  const right = letterPairs(b);
  if (!left.length || !right.length) {
    return a === b ? 1 : 0;
  }
  const unmatched = new Map<string, number>();
  for (const pair of left) {
    unmatched.set(pair, (unmatched.get(pair) ?? 0) + 1);
  }
  let shared = 0;
  for (const pair of right) {
    const count = unmatched.get(pair) ?? 0;
    if (count > 0) {
      unmatched.set(pair, count - 1);
      shared += 1;
    }
  }
  return (2 * shared) / (left.length + right.length);
}

function letterPairs(text: string): Array<string> {
  const letters = [...text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "")];
  return letters.slice(1).map((letter, i) => letters[i] + letter);
}
