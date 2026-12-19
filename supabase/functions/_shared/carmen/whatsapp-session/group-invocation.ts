import { DEFAULT_ASSISTANT_NAME } from "../assistant-name.ts";
import { HB, HE, asCarmenName } from "./call-words.ts";

// Built-in assistant names that wake her everywhere alongside "כרמן"/"קרמן".
const BUILTIN_CALL_WORDS = ["לילו", DEFAULT_ASSISTANT_NAME];

// Whole-word Carmen name (כרמן / קרמן / קארמן / כארמן).
const CARMEN_NAME_WORD_RE = new RegExp(`${HB}[כק]א?רמן${HE}`, "u");

// Third-person / reporting about Carmen ("כרמן אמורה…", "כרמן שלחה…").
const CARMEN_THIRD_PERSON_RE = new RegExp(
  `${HB}[כק]א?רמן\\s+(?:אמורה|אמורות|אמורים|אמור|צריכה|צריכות|צריכים|צריך|שלחה|שלחו|שלח|אמרה|אמרו|אמר|ענתה|ענו|ענה|הגיבה|הגיבו|הגיב|עשתה|עשו|עשה|רוצה|יודעת|יודעים|יודע|יכולה|יכולים|יכול|הייתה|היו|היה|תהיה|יהיה|לא\\s+אמורה)${HE}`,
  "u",
);

const CARMEN_ABOUT_RE = new RegExp(`${HB}(?:על|בלי)\\s+[כק]א?רמן${HE}`, "u");

const CARMEN_WHY_WHEN_RE = new RegExp(
  `${HB}(?:למה|מתי|איפה|איך)\\s+[כק]א?רמן${HE}`,
  "u",
);

// Direct 2nd-person ask / imperative right after the name.
const CARMEN_DIRECT_AFTER_NAME_RE = new RegExp(
  `${HB}[כק]א?רמן\\s*[,:!?]?\\s*(?:ת[א-ת]{2,}|בבקשה|please|בואי|בוא|עזרי|עזור|את${HE}|ראית|שמעת)`,
  "u",
);

// Greeting right before her name, at the start of the message.
const CARMEN_GREETING_PREFIX_RE = new RegExp(
  `^\\s*(?:היי|הי|הייי|שלום|אהלן|הלו|בוקר טוב|צהריים טובים|ערב טוב|לילה טוב|hi|hey|hello)\\s*[,!]?\\s*(?=[כק]א?רמן${HE})`,
  "iu",
);

// Second-person words addressed to her. Not "את": it is also the object marker.
const SECOND_PERSON_RE = new RegExp(
  `${HB}(?:אותך|לך|ממך|שלך|איתך|אלייך)${HE}`,
  "u",
);

// Short words ending in ה that are not third-person past verbs.
const NOT_A_VERB = new Set([
  "מה",
  "זה",
  "למה",
  "כמה",
  "איזה",
  "הנה",
  "שאלה",
  "בקשה",
]);

// "בדקה …", "לא ענתה …": a third-person past verb opening the remainder.
function opensWithThirdPersonVerb(after: string): boolean {
  const words = after.split(/[\s,.:;!?]+/u).filter(Boolean);
  const word = words[0] === "לא" ? words[1] || "" : words[0] || "";
  return /^[א-ת]{3,}ה$/u.test(word) && !NOT_A_VERB.has(word);
}

const MEETING_URL_RE =
  /https?:\/\/(?:[\w.-]+\.)?(?:zoom\.us\/\S+|meet\.google\.com\/\S+|teams\.microsoft\.com\/\S+|teams\.live\.com\/\S+)/i;

/**
 * Group turns wake Carmen only when she is DIRECTLY addressed / asked to act.
 * Talking ABOUT her in third person must stay silent. If uncertain → false.
 * `callWords` are other names that call her (a picked character's call words,
 * AIO-570); each is read as her name, so the same address rules apply.
 */
export function groupMessageInvokesCarmen(
  message: string,
  callWords: Array<string> = [],
): boolean {
  const content = asCarmenName(
    String(message || "")
      .replace(/^\s*🎤\s*/, "")
      .trim(),
    [...BUILTIN_CALL_WORDS, ...callWords],
  );
  if (!content) {
    return false;
  }
  if (!CARMEN_NAME_WORD_RE.test(content)) {
    return false;
  }

  // Reporting / third person — never wake.
  if (CARMEN_THIRD_PERSON_RE.test(content)) {
    return false;
  }
  if (CARMEN_ABOUT_RE.test(content)) {
    return false;
  }
  if (CARMEN_WHY_WHEN_RE.test(content)) {
    return false;
  }

  // Clear direct command / request: "כרמן תבדקי…", "כרמן תצטרפי", "כרמן תבקשי…"
  if (CARMEN_DIRECT_AFTER_NAME_RE.test(content)) {
    return true;
  }

  // Greeting aimed at her ("היי כרמן, …"): judge the rest like a vocative.
  const greeted = CARMEN_GREETING_PREFIX_RE.test(content);
  const vocative = greeted
    ? content.replace(CARMEN_GREETING_PREFIX_RE, "")
    : content;

  // Vocative at start of message.
  if (/^\s*[כק]א?רמן(?:\s*[,:!?]|$|\s)/u.test(vocative)) {
    const after = vocative.replace(/^\s*[כק]א?רמן\s*[,:!]?\s*/u, "").trim();
    if (!after) {
      return true;
    } // bare "כרמן" / "היי כרמן"
    if (/^[?!]/.test(after)) {
      return true;
    }
    // Question directed at her: "כרמן מה מצב…?"
    if (
      /^(מה|איך|מתי|איפה|למה|האם|יש|אפשר|תוכלי|את)(?:$|[\s,.:;!?])/u.test(after)
    ) {
      return true;
    }
    // Meeting join link right after addressing her.
    if (MEETING_URL_RE.test(after)) {
      return true;
    }
    // Reporting about her ("כרמן בדקה את הדוח?") never wakes her.
    if (opensWithThirdPersonVerb(after)) {
      return false;
    }
    // Short introduction after a greeting: "היי כרמן, זאת אנה".
    if (greeted && after.split(/\s+/u).length <= 3) {
      return true;
    }
    // Opens with her name and asks something / speaks to her in 2nd person:
    // "כרמן על כל שאלה את עונה פעמיים?"
    if (/[?？]\s*$/u.test(after) || SECOND_PERSON_RE.test(after)) {
      return true;
    }
    // Uncertain remainder after the name → stay silent.
    return false;
  }

  // Mid-message meeting join still requires an explicit ask: "כרמן תצטרפי <url>"
  if (
    MEETING_URL_RE.test(content) &&
    /[כק]א?רמן\s*[,:!]?\s*(?:תצטרפ|בואי|בוא|join)(?:$|[\s,.:;!?])/iu.test(
      content,
    )
  ) {
    return true;
  }

  // Name appears mid-sentence without a clear direct ask → do not respond.
  return false;
}
