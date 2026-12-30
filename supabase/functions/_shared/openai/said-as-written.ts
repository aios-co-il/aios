/** The least share of letter pairs the speech and the text have in common; the rest is spelling. */
const MIN_SIMILARITY = 0.85;
const NIKUD = /[\u0591-\u05C7]/g;
const NOT_A_LETTER = /[^\p{L}]/gu;

/**
 * Whether the speech says the text it was given. The model that speaks is a chat model, so it can
 * answer a question, or drop a sentence, instead of reading it. Digits are left out, since a
 * transcript may write a spoken number either way.
 */
export function saidAsWritten(text: string, transcript: string): boolean {
  const written = letterPairs(text);
  const said = letterPairs(transcript);
  if (written.length === 0) {
    return true;
  }

  const left = new Map<string, number>();
  for (const pair of written) {
    left.set(pair, (left.get(pair) ?? 0) + 1);
  }
  let shared = 0;
  for (const pair of said) {
    const count = left.get(pair) ?? 0;
    if (count > 0) {
      left.set(pair, count - 1);
      shared += 1;
    }
  }

  return (2 * shared) / (written.length + said.length) >= MIN_SIMILARITY;
}

/** Each two neighbouring letters of the text, without nikud, spaces and punctuation. */
function letterPairs(text: string): Array<string> {
  const letters = text
    .normalize("NFC")
    .replace(NIKUD, "")
    .replace(NOT_A_LETTER, "")
    .toLowerCase();
  return Array.from({ length: Math.max(0, letters.length - 1) }, (_, i) =>
    letters.slice(i, i + 2),
  );
}
