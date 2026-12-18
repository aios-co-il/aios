/**
 * Clauses of the motion captions (motion-captions.ts): where the narration breaks hard (a
 * sentence end, a pause, a scene cut) or softly (a comma, a dash), and the clauses in phrases.
 */
import { displayWord } from "./motion-words.ts";
import { MAX_WORDS, phraseSizes } from "./motion-phrases.ts";

import type { FramedWord } from "./types.ts";

/** A pause this long ends a phrase. */
const PAUSE_S = 0.35;

/** The sorted words in phrases that never span a hard break (clausesOf, splitClause). */
export function phrasesOf(
  sorted: Array<FramedWord>,
  breaks: { cuts: Array<number>; fps: number },
) {
  return clausesOf(sorted, breaks).flatMap(splitClause);
}

/**
 * The sorted words as clauses: a sentence end, a pause or a cut (`cuts`) is a hard break, a
 * comma or a dash a soft one. A word with nothing to show (a dash) only breaks softly. A single
 * word next to a soft break joins its neighbour when the phrase stays short.
 */
function clausesOf(
  sorted: Array<FramedWord>,
  { cuts, fps }: { cuts: Array<number>; fps: number },
) {
  const clauses: Array<{ words: Array<ShownWord>; after: "hard" | "soft" }> =
    [];
  let current: Array<ShownWord> = [];
  let pendingSoft = false;
  let previous: FramedWord | null = null;
  for (const word of sorted) {
    const shown = displayWord(word.text);
    if (!shown) {
      if (current.length) {
        pendingSoft = true;
      }
      continue;
    }
    if (previous && current.length) {
      const said = previous.text.trim();
      const before = previous;
      const hard =
        cuts.some((f) => before.startFrame < f && f <= word.startFrame) ||
        /[.!?…]["'”)]*$/.test(said) ||
        word.startFrame - previous.endFrame > PAUSE_S * fps;
      const soft = pendingSoft || /[,;:—–]["'”)]*$/.test(said);
      if (hard || soft) {
        clauses.push({ words: current, after: hard ? "hard" : "soft" });
        current = [];
      }
    }
    pendingSoft = false;
    current.push({ ...word, shown });
    previous = word;
  }
  if (current.length) {
    clauses.push({ words: current, after: "hard" });
  }
  for (let i = 0; i < clauses.length; i++) {
    const clause = clauses[i];
    if (clause.words.length !== 1) {
      continue;
    }
    const before = clauses[i - 1];
    const next = clauses[i + 1];
    if (before?.after === "soft" && before.words.length < MAX_WORDS) {
      before.words.push(...clause.words);
      before.after = clause.after;
    } else if (
      next &&
      clause.after === "soft" &&
      next.words.length < MAX_WORDS
    ) {
      next.words.unshift(...clause.words);
    } else {
      continue;
    }
    clauses.splice(i, 1);
    i -= 1;
  }
  return clauses.map((clause) => clause.words);
}

/** A clause of words in phrases (phraseSizes). */
function splitClause(words: Array<ShownWord>) {
  const groups: Array<Array<ShownWord>> = [];
  let at = 0;
  for (const size of phraseSizes(words.map((word) => word.shown))) {
    groups.push(words.slice(at, at + size));
    at += size;
  }
  return groups;
}

/** A framed word with the form it is shown in (displayWord). */
interface ShownWord extends FramedWord {
  shown: string;
}
