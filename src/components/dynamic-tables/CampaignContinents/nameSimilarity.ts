import { normalizeName } from "./campaignContinent";

/** Words nearly every campaign of a travel account has. */
const COMMON_WORDS = new Set(["טיול"]);

/** How many of one campaign name's Hebrew words the other name has too. */
export function sharedWordCount(name: string, other: string): number {
  const otherForms = wordsOf(other).map(wordForms);
  return wordsOf(name).filter((word) => {
    const forms = wordForms(word);
    return otherForms.some((candidates) =>
      candidates.some((form) => forms.includes(form)),
    );
  }).length;
}

/** The name's distinct Hebrew words of three letters or more. */
function wordsOf(name: string): Array<string> {
  const words = normalizeName(name).match(/[א-ת][א-ת']{2,}/g) ?? [];
  return [...new Set(words)].filter((word) => !COMMON_WORDS.has(word));
}

/** The word as typed and without one or two prefix letters ("בפסח", "פסח"). */
function wordForms(word: string): Array<string> {
  const forms = [word];
  for (const cut of [1, 2]) {
    if (word.length - cut >= 3 && /^[ולבהמש]+$/.test(word.slice(0, cut))) {
      forms.push(word.slice(cut));
    }
  }
  return forms;
}
