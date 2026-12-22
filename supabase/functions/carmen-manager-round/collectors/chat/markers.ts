/**
 * Deterministic markers of what a client wrote: a request (a question or a
 * request verb) and a complaint (the shared complaint words). They decide
 * alone for direct chats and whenever the LLM gives no verdict; a confident
 * verdict that judged the flagged lines can add to them or clear them
 * (verdict.ts DROP_CONFIDENCE).
 */
import { hasComplaintWords } from "../../../_shared/client-signals/complaint-words.ts";

export type Markers = { request: boolean; complaint: boolean };

const QUESTION = /[?؟？]/;

const REQUEST_WORDS =
  /אפשר|תוכל|צריך|צריכ|בבקשה|נא ל|תשלח|שלחו|לשלוח|תעלה|תעלו|להעלות|תעדכנ|לעדכן|מתי|תחזור|תחזרי|תחזרו|לחזור אלי|תבדק|תבדוק|לבדוק|תוסיפ|להוסיף|לשנות|תשנה|תשנו|להוריד|תוריד|לעצור|תעצור|מחכה|מחכים|דחוף/;

/** Request words that are only an infinitive ("to send"): whose act they name depends on the sentence. */
const INFINITIVE =
  "לשלוח|להעלות|לעדכן|לחזור אלי|לבדוק|להוסיף|לשנות|להוריד|לעצור";

/**
 * The client saying what they will do ("ננסה לשלוח לך", "אשתדל מחר לעדכן"):
 * the commitment and its own infinitive, at most one word apart on one line.
 * Only that infinitive is the client's act; a request elsewhere in the
 * message, even on the next line, stays.
 */
const OWN_COMMITMENT = new RegExp(
  `(?:^|[\\s,.])(?:ננסה|נשתדל|אנסה|אשתדל|נדאג|אדאג)(?:[ \\t]+\\S+)?[ \\t]+(?:${INFINITIVE})`,
  "g",
);

/** Thanks, acknowledgements and emoji: no answer is owed. */
const ACK_WORDS = new Set([
  "תודה",
  "רבה",
  "תנקס",
  "סבבה",
  "אוקי",
  "אוקיי",
  "ok",
  "okay",
  "מעולה",
  "מצוין",
  "מצויין",
  "יופי",
  "אחלה",
  "קיבלתי",
  "בסדר",
  "נהדר",
  "מושלם",
  "thanks",
]);

/**
 * Acknowledgements that report the client got something: after a request
 * they may mean it was met outside the thread (e.g. a scheduled report).
 */
const RECEIPT_WORDS: ReadonlySet<string> = new Set(["קיבלתי"]);

/** The markers over the client's waiting messages. */
export function readMarkers(texts: Array<string>): Markers {
  return {
    request: texts.some(isRequest),
    complaint: texts.some(hasComplaintWords),
  };
}

/** True when every message is only thanks, acknowledgements or emoji. */
export function onlyAcknowledgements(texts: Array<string>): boolean {
  return texts.every(isAcknowledgement);
}

/** True when every message is only thanks or emoji: acknowledgements without a receipt word. */
export function onlyThanks(texts: Array<string>): boolean {
  return texts.every(
    (text) =>
      isAcknowledgement(text) &&
      !wordsOf(text).some((word) => RECEIPT_WORDS.has(word)),
  );
}

/** A question, or a request verb in a message that is not just thanks. */
function isRequest(text: string): boolean {
  if (QUESTION.test(text)) {
    return true;
  }
  if (isAcknowledgement(text)) {
    return false;
  }
  return REQUEST_WORDS.test(text.replace(OWN_COMMITMENT, " "));
}

/** Only thanks, acknowledgements, punctuation or emoji. */
function isAcknowledgement(text: string): boolean {
  return wordsOf(text).every((word) => ACK_WORDS.has(word));
}

/** The lower-cased words of a message, without punctuation or emoji. */
function wordsOf(text: string): Array<string> {
  return text
    .toLowerCase()
    .replace(/[\p{P}\p{S}]+/gu, " ")
    .split(/\s+/)
    .filter(Boolean);
}
