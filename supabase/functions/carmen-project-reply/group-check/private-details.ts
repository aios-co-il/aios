/**
 * The fixed part of the check on an answer to a WhatsApp group: a detail that the group has not
 * seen itself. Pure; group-check/check.ts reads what it compares with.
 */

/** Why an answer is kept from the group; the owner reads it in `REASON_TEXT`. */
export type PrivateDetail =
  "secret" | "email" | "phone" | "client" | "private_memory";

/** Words in a row that an answer may share with the owner's memory before it counts as a copy. */
const SHARED_RUN = 6;
/** A client name shorter than this is too often an ordinary word. */
const MIN_NAME_CHARS = 3;

const UUID_RE =
  /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi;
const EMAIL_RE = /[^\s@<>()"',;:]+@[^\s@<>()"',;:]+\.[a-z]{2,}/gi;
const DATE_RE = /\b\d{1,2}[./]\d{1,2}(?:[./]\d{2,4})?\b|\b20\d\d-\d\d-\d\d\b/g;
/** 9 to 13 digits, with up to two separators between two of them. */
const PHONE_RE = /(?<!\d)\d(?:[-.\s()]{0,2}\d){8,12}(?!\d)/g;
/** A run as long as a key or token. */
const LONG_RUN_RE = /[\w\-.+=]{24,}/g;
/** A part of a readable name, such as a file's: only letters or only digits. */
const READABLE_PART_RE = /^(?:[a-z]*|\d+)$/i;
const SECRET_LABEL_RE =
  /(?:password|passwd|secret|api[ _-]?key|token|bearer|סיסמ[אה]|טוקן|מפתח)\s*(?:is|הוא|היא)?\s*[:=]\s*\S+/gi;

/** The first private detail of the answer that `known`, the group's own text, does not hold. */
export function privateDetail(
  answer: string,
  known: string,
  clientNames: ReadonlyArray<string>,
  memory: ReadonlyArray<string>,
): PrivateDetail | null {
  const text = answer.replace(UUID_RE, " ");
  const knownLower = known.toLowerCase();

  /** Whether a match of the pattern is missing from the group's own text. */
  function unseen(pattern: RegExp): boolean {
    return (text.match(pattern) ?? []).some(
      (match) => !knownLower.includes(match.toLowerCase()),
    );
  }

  const token = (text.match(LONG_RUN_RE) ?? []).some(
    (run) => looksLikeToken(run) && !known.includes(run),
  );
  if (token || unseen(SECRET_LABEL_RE)) {
    return "secret";
  }
  if (unseen(EMAIL_RE)) {
    return "email";
  }
  if (hasUnseenPhone(text, known)) {
    return "phone";
  }
  const answerWords = wordsOf(answer);
  const knownWords = wordsOf(known);
  if (
    clientNames.some(
      (name) =>
        name.trim().length >= MIN_NAME_CHARS &&
        hasName(answerWords, name) &&
        !hasName(knownWords, name),
    )
  ) {
    return "client";
  }
  return copiesMemory(answerWords, knownWords, memory)
    ? "private_memory"
    : null;
}

/** Whether a long run mixes letters and digits inside one of its parts, unlike a file's name. */
function looksLikeToken(run: string): boolean {
  return run.split(/[-_.+=]/).some((part) => !READABLE_PART_RE.test(part));
}

/** Whether the answer holds a phone number that the group's text does not, however it is spaced. */
function hasUnseenPhone(text: string, known: string): boolean {
  const knownDigits = known.replace(/\D/g, "");
  return (text.replace(DATE_RE, " | ").match(PHONE_RE) ?? []).some(
    (match) => !knownDigits.includes(match.replace(/\D/g, "").slice(-9)),
  );
}

/** The text's words in lower case, without punctuation. */
function wordsOf(text: string): Array<string> {
  return text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
}

/** Whether the name stands in the words as whole words; a one-letter Hebrew prefix is allowed. */
function hasName(words: ReadonlyArray<string>, name: string): boolean {
  const [first, ...rest] = wordsOf(name);
  if (!first) {
    return false;
  }
  return words.some(
    (word, at) =>
      (word === first ||
        (/^[ובלמהשכ]$/.test(word.slice(0, -first.length)) &&
          word.endsWith(first))) &&
      rest.every((next, offset) => words[at + 1 + offset] === next),
  );
}

/** Whether the answer repeats a run of words from the owner's memory that the group never saw. */
function copiesMemory(
  answer: ReadonlyArray<string>,
  known: ReadonlyArray<string>,
  memory: ReadonlyArray<string>,
): boolean {
  const seen = runsOf(known);
  const own = new Set(memory.flatMap((item) => [...runsOf(wordsOf(item))]));
  return [...runsOf(answer)].some((run) => own.has(run) && !seen.has(run));
}

/** Every run of SHARED_RUN words in a row. */
function runsOf(words: ReadonlyArray<string>): Set<string> {
  const runs = new Set<string>();
  for (let at = 0; at + SHARED_RUN <= words.length; at++) {
    runs.add(words.slice(at, at + SHARED_RUN).join(" "));
  }
  return runs;
}
