// The words that route a workshop message: films, edits, static pieces, questions about Carmen.
import { isExplicitDevTaskApproval } from "../dev-task-approval-words.ts";
import { VIDEO_WORDS } from "./defaults.ts";
import {
  isExplicitApprovalPhrase,
  isExplicitRejectionPhrase,
} from "../wa-approval-flow.ts";

// JS \b does not see Hebrew letters, so short Hebrew words use [א-ת] lookarounds: "סרט" also
// after a prefix ("הסרט"), "ערכי" as a verb (also "וערכי", not "הערכים" or "ערכי המותג"), and "סטורי" not
// inside "היסטוריה".
export const EDITOR =
  /(מהחומרים|מהחומר|מהקבצים|מהסרטונים|מהתמונות שלי|מהקטעים|שהעליתי|שהעלתי|שצילמתי|לערוך|(?<![א-ת])ו?ערכי(?![א-ת])(?!\s+ה?(?:מותג|חברה|עסק|ליבה))|תערכי|עריכה|עריכת|חתכי|לחתוך|footage|\bedit\b)/i;
export const VIDEO =
  /(סרטון|וידאו|וידיאו|רילס|(?<![א-ת])[הבלמושכ]{0,3}ריל(?![א-ת])|טיקטוק|פרומו|תסריט|סטוריבורד|הנפש|ליפ ?סינק|קריינ|\bvideo\b|\breel|\bfilm\b|\bpromo\b|lip ?sync)/i;
/** "סרט" alone (also "הסרט", "סרטים") is a film unless the message asks for a post or an ad about films. */
export const FILM_NOUN = /(?<![א-ת])[הבלמושכ]{0,3}סרט(?:ים|י)?(?![א-ת])/;
/** A new static deliverable: moves to the designer even inside a film project. */
export const STATIC_DELIVERABLE =
  /(פוסט|מודע|באנר|(?<!י)סטורי|פלייר|קרוסלה|\bpost\b|\bbanner\b|\bflyer\b|\bad\b)/i;
/** Picture words: the designer's only when the open project is not a film. */
export const STATIC_HINT =
  /(תמונ|קריאייטיב|לוגו|גרפיק|עיצוב|\bstatic\b|\bimage\b)/i;

/** Carmen's persona names (skin-roles.ts) as the user says them: "המעצבת שלך". */
const PERSONA =
  "(?:מנהלת\\s+ה?שיווק|קופירייטרית|במאית|מפיקה|מעצבת|עורכת(?:\\s+ה?וידאו)?|בונת\\s+ה?אתרים|אוטומטורית|קמפיינרית|אנליסטית)";

/**
 * Questions about Carmen herself: her skins or personas and their images, what she can do, what
 * she has access to, who she is. "תמונ" in such a question is not a picture to design. A skin
 * word counts only as hers ("הסקינים", "הסקין שלך"), never skincare ("סקינקר", "סקין קר") or
 * skinny jeans ("סקיני").
 */
const ABOUT_HER_SKINS = new RegExp(
  [
    "(?<![א-ת])[בהולש]{0,2}סקינ(?:ים|ס)(?![א-ת])",
    `(?<![א-ת])ה?סקין\\s+(?:שלך|של\\s+(?:כרמן|ה?${PERSONA}))`,
    "(?<![א-ת])ה?(?:פרסונות|דמויות|תפקידים)\\s+שלך",
    "(?<![א-ת])[בלש]?הפרסונות(?![א-ת])(?!\\s+(?:של|ל|ש))",
    "\\bskins\\b",
    "\\byour\\s+(?:skins?|personas?)\\b",
  ].join("|"),
  "i",
);
/** Her own picture, or a persona's: "תמונה שלך", "איך נראית המעצבת שלך". */
const ABOUT_HER_LOOKS = new RegExp(
  [
    "תמונ(?:ה|ות)\\s+(?:של\\s+)?(?:עצמך|שלך)",
    `(?:תמונ|נראית|נראות|דיוקן)\\S*(?:\\s+\\S+){0,4}?\\s+ה?${PERSONA}\\s+שלך`,
    `ה?${PERSONA}\\s+שלך(?:\\s+\\S+){0,3}?\\s+(?:נראית|תמונ)`,
  ].join("|"),
  "i",
);
const ABOUT_HER_ABILITIES =
  /(יש\s+לך\s+(גישה|הרשאה|אפשרות\s+לגשת)|(?<![א-ת])את\s+(יכולה\s+לגשת|מסוגלת\s+לגשת|רואה\s+את\s+התמונות)|מה\s+את\s+(יודעת|יכולה|מסוגלת)\s+לעשות|(?<![א-ת])ה?יכולות\s+(שלך|יש\s+לך)|(?<![א-ת])ה?כלים\s+שלך|(?:אילו|איזה|באילו|באיזה)\s+(כלים|יכולות|סקילים|סקילס)|(?<![א-ת])[בהו]?סקיל(?:ים|ס)(?![א-ת])|(?<![א-ת])מי\s+את(?![א-ת])|איך\s+את\s+(נראית|עובדת)|\bwhat\s+can\s+you\s+do\b|\bdo\s+you\s+have\s+access\b|\byour\s+skills\b)/i;
/** Asking for a deliverable: then the message is work, whatever it says about her. */
const MAKE =
  /(?<![א-ת])(?:ו?ת(?:עשי|כיני|ייצרי|צרי|עצבי)|צרי|ליצור|לייצר|לעצב|להכין)(?![א-ת])|\b(?:make|create|design)\b/i;

/** The message asks for a film or a video ("סרטון", "רילס", "תנפישי"). */
export function asksForVideo(message: string | null | undefined) {
  return VIDEO.test(message ?? "") || FILM_NOUN.test(message ?? "");
}

/** The message asks about Carmen herself, not for work to be made. */
export function aboutCarmen(message: string | null | undefined): boolean {
  const text = String(message ?? "");
  if (
    VIDEO.test(text) ||
    FILM_NOUN.test(text) ||
    STATIC_DELIVERABLE.test(text) ||
    MAKE.test(text)
  ) {
    return false;
  }
  return (
    ABOUT_HER_SKINS.test(text) ||
    ABOUT_HER_LOOKS.test(text) ||
    ABOUT_HER_ABILITIES.test(text)
  );
}

/** Quoted words: what a scene should say or show ("שתגיד 'אני מריצה לך מודעות'"), not a request. */
const QUOTED = /["“”״][^"“”״]*["“”״]|['‘’׳][^'‘’׳]*['‘’׳]/g;

/**
 * With a scene picked, only a request to make a new post or ad leaves the film: a verb of making
 * and a static deliverable outside quotes ("סצנה 3: תכיני גם פוסט עם התמונה הזאת").
 */
export function asksForStatic(text: string) {
  const own = text.replace(QUOTED, " ");
  return MAKE.test(own) && STATIC_DELIVERABLE.test(own);
}

/** A bare yes or no ("כן", "כן, לשלוח", "לא"): an answer to Carmen, not a new request. */
export function bareReply(text: string) {
  return (
    isExplicitApprovalPhrase(text) ||
    isExplicitRejectionPhrase(text) ||
    isExplicitDevTaskApproval(text)
  );
}

/**
 * Where the message first names another deliverable than a landing page: a film, in the words
 * project planning reads too (defaults.ts VIDEO_WORDS), or a static piece. -1 when it names none.
 */
export function firstOtherDeliverable(text: string): number {
  const found = [VIDEO, FILM_NOUN, VIDEO_WORDS, STATIC_DELIVERABLE]
    .map((words) => text.search(words))
    .filter((index) => index >= 0);
  return found.length > 0 ? Math.min(...found) : -1;
}
