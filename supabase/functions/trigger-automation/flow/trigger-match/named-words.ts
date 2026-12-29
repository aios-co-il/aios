// Reads a message as words, with each configured name as one word.

export interface Word {
  text: string;
  /** The punctuation, line break or emoji before the word, if any. */
  breakBefore: string;
  /** The same after the word. */
  breakAfter: string;
}

const WORD_OR_GAP = /[\p{L}\p{N}@]+(?:['"׳״’][\p{L}\p{N}]+)*|[^\p{L}\p{N}@]+/gu;

function readWords(text: string): Array<Word> {
  const words: Array<Word> = [];
  let gap = "";
  for (const part of text.match(WORD_OR_GAP) ?? []) {
    if (!/[\p{L}\p{N}@]/u.test(part)) {
      // Spaces and a slash ("דוד/דנה") keep one clause; anything else ends it.
      gap = /^[ \t/*]*$/.test(part) ? "" : part;
      if (words.length > 0) {
        words[words.length - 1].breakAfter = gap;
      }
      continue;
    }
    words.push({ text: part, breakBefore: gap, breakAfter: "" });
    gap = "";
  }
  return words;
}

/** Joins each run of words that spells the name into one word. */
function joinName(words: Array<Word>, name: string): Array<Word> {
  const parts = name.split(" ");
  if (parts.length === 1) {
    return words;
  }
  const joined: Array<Word> = [];
  for (let i = 0; i < words.length; i++) {
    const run = words.slice(i, i + parts.length);
    const and = run[0].text === `ו${parts[0]}` ? "ו" : "";
    const spellsName =
      run.length === parts.length &&
      run.every((word, j) => word.text === (j ? "" : and) + parts[j]) &&
      run.slice(1).every((word) => !word.breakBefore);
    if (!spellsName) {
      joined.push(words[i]);
      continue;
    }
    i += parts.length - 1;
    joined.push({
      ...run[0],
      text: and + name,
      breakAfter: words[i].breakAfter,
    });
  }
  return joined;
}

/** "דודדדד" is "דוד" drawn out. */
function shortenName(word: Word, names: Set<string>): Word {
  const text = word.text.replace(/(\p{L})\1{2,}/gu, "$1");
  return names.has(text) ? { ...word, text } : word;
}

/** The words of a text, where a name of several words is one word. */
export function readNamedWords(text: string, names: Set<string>): Array<Word> {
  // The longest name first: "דוד כהן לוי" before "דוד כהן".
  return [...names]
    .sort((a, b) => b.length - a.length)
    .reduce(joinName, readWords(text))
    .map((word) => shortenName(word, names));
}
