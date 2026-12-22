/**
 * Phrase layout of the motion captions (motion-captions.ts): how a clause of words breaks into
 * phrases of two to four, and how a phrase splits into one or two lines.
 */
import { leansOnNext } from "./motion-words.ts";

export const MAX_WORDS = 4;

/**
 * Where a clause of `words` breaks into phrases: two to four words each (one only for a
 * one-word clause), as few phrases as fit, balanced, and not ending on a word that leans on the
 * next ("מנהלת השיווק | של העסק שלך"). Returns the phrase sizes.
 */
export function phraseSizes(words: Array<string>) {
  const n = words.length;
  if (n <= MAX_WORDS) {
    return n ? [n] : [];
  }
  const leans = words.map(leansOnNext);
  const fewest = Math.ceil(n / MAX_WORDS);
  let best: { total: number; sizes: Array<number> } | null = null;
  for (const k of [fewest, fewest + 1]) {
    const mean = n / k;
    // cost[i][g]: the best split of the first i words into g phrases.
    const cost = Array.from({ length: n + 1 }, (): Array<number> =>
      Array(k + 1).fill(Infinity),
    );
    const from = Array.from({ length: n + 1 }, (): Array<number> =>
      Array(k + 1).fill(0),
    );
    cost[0][0] = 0;
    for (let g = 1; g <= k; g++) {
      for (let i = 2; i <= n; i++) {
        for (let size = 2; size <= Math.min(MAX_WORDS, i); size++) {
          const prev = cost[i - size][g - 1];
          if (prev === Infinity) {
            continue;
          }
          const lean = i < n && leans[i - 1] ? 3 : 0;
          const value = prev + lean + (size - mean) ** 2;
          if (value < cost[i][g]) {
            cost[i][g] = value;
            from[i][g] = size;
          }
        }
      }
    }
    // One more phrase than needed only when it avoids a leaning end.
    const total = cost[n][k] + (k - fewest);
    if (total < (best?.total ?? Infinity)) {
      const sizes: Array<number> = [];
      for (let i = n, g = k; g > 0; g--) {
        sizes.unshift(from[i][g]);
        i -= from[i][g];
      }
      best = { total, sizes };
    }
  }
  return best?.sizes ?? [n];
}

/** Splits a phrase into one or two lines, balanced by width: which line each word is on. */
export function phraseLines(widths: Array<number>, maxLineChars: number) {
  const gaps = widths.length - 1;
  const total = widths.reduce((sum, w) => sum + w, 0) + gaps;
  if (widths.length < 2 || total <= maxLineChars) {
    return widths.map(() => 0);
  }
  let best = 1;
  let bestWidth = Infinity;
  for (let cut = 1; cut < widths.length; cut++) {
    const first = widths.slice(0, cut).reduce((s, w) => s + w, 0) + cut - 1;
    const widest = Math.max(first, total - first - 1);
    if (widest < bestWidth) {
      bestWidth = widest;
      best = cut;
    }
  }
  return widths.map((_, index) => (index < best ? 0 : 1));
}
