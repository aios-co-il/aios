// A spoken approval of a queued request: a voice note's transcript says
// "כן ל-0518, כן ל-0518" where a typed reply says "כן 0518". The transcript
// adds a "ל-" before the code, repeats it and wraps it in other words, so the
// strict typed pattern (run-ai-agent/approvals/reply.ts) misses it.

const MAX_SPOKEN_LENGTH = 160;
const APPROVE_WORD = "(?:כן|מאשר|מאשרת|אשר|אשרי|תאשרי)";
// "לא" anywhere refuses (even inside "לאחר": failing closed is fine); the
// other words only as whole words, so "אל תאשר 0518" never approves.
const REJECT_WORD_RE =
  /(?:לא|(?<![\p{L}\p{N}])(?:אל|דחה|דחי|בטל|בטלי|ביטול|לבטל|עצור|אסור|stop|no)(?![\p{L}\p{N}]))/iu;
// The approval word starts a word: "תאשר" inside "אל תאשר" is not "אשר".
const SPOKEN_CODE_RE = new RegExp(
  `(?<![\\p{L}\\p{N}])${APPROVE_WORD}[\\s,:\\-–]*(?:ל|את|קוד)?[\\s\\-–]*#?(\\d{4}|\\d{6})(?!\\p{Nd})`,
  "gu",
);

/** A typed "כן 4821": the whole reply is an approval word and a code. */
export const TYPED_APPROVE_CODE_RE =
  /^(?:כן|מאשר|מאשרת|אשר|אשרי|תאשרי|yes|approve|ok)[\s,:\-–]*(?:קוד\s*)?#?(\d{6}|\d{4})[\s.!]*$/iu;

/**
 * The code a reply approves, typed ("כן 4821") or spoken, or null. Such a
 * reply answers Carmen's approval queue, so it never goes to a project.
 */
export function approvedCode(text: unknown): string | null {
  const typed = String(text ?? "")
    .replace(/🎤/gu, " ")
    .replace(/[\u200e\u200f\u202a-\u202e]/gu, "")
    .replace(/\s+/gu, " ")
    .trim()
    .match(TYPED_APPROVE_CODE_RE);
  return typed ? typed[1] : spokenApprovalCode(text);
}

/** True when the text is a voice note's transcript ("🎤 …"). */
export function isSpokenText(text: unknown): boolean {
  return typeof text === "string" && text.trimStart().startsWith("🎤");
}

/**
 * The code a voice note approves, or null. Every number in the transcript must
 * be that one code, each said right after an approval word, and no rejection
 * word may appear, so a transcript that names two requests or says no is never
 * read as approving one.
 */
export function spokenApprovalCode(text: unknown): string | null {
  if (!isSpokenText(text)) {
    return null;
  }
  const spoken = String(text)
    .replace(/🎤/gu, " ")
    .replace(/[\u200e\u200f\u202a-\u202e]/gu, "")
    .replace(/\s+/gu, " ")
    .trim();
  if (!spoken || spoken.length > MAX_SPOKEN_LENGTH) {
    return null;
  }
  if (REJECT_WORD_RE.test(spoken)) {
    return null;
  }
  const said = [...spoken.matchAll(SPOKEN_CODE_RE)].map((match) => match[1]);
  // Any script's digits count, so "0518٣" is one five-digit number, not 0518.
  const numbers = spoken.match(/\p{Nd}+/gu) ?? [];
  if (said.length === 0 || said.length !== numbers.length) {
    return null;
  }
  const code = said[0];
  return [...said, ...numbers].every((n) => n === code) ? code : null;
}
