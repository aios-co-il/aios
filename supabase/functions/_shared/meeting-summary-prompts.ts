import { EXTRAS_MARKER } from "./meeting-summary/claude-answer.ts";
import { SUMMARY_EXTRAS_SYSTEM_PROMPT } from "./meeting-summary/extras-prompt.ts";

/** Mandatory sections on every meeting summary (all summary paths). */
export const MEETING_SUMMARY_SECTION_TEMPLATE = `מבנה הסיכום (חובה — בסדר הזה, כותרות ## בדיוק כפי שנכתבו):

## תקציר מנהלים
3–6 נקודות (•) עם מטרת הפגישה, התוצאות והדגשים העסקיים.

## נושאים שנדונו
לכל נושא מהותי: כותרת ### ופירוט עובדות, מספרים, סטטוסים והחלופות. אל תאחד נושאים אם האיחוד משמיט פרטים.

## החלטות
רק החלטות שהתקבלו במפורש. מי אישר, כשברור מהמקור. הצעה או שאלה פתוחה אינן החלטה.

## משימות לביצוע
טבלת Markdown בפורמט:
| משימה | אחראי | דדליין |
כל התחייבות לפעולה בשורה נפרדת.
אחראי: השם של מי שמבצע, גם כשהוא מהצד השני או לא מוכר. לא נאמר שם, אבל ברור מהפגישה מי מטפל בתחום (למשל מי שמנהל את הפייסבוק) — כתוב את שמו; תחום של שני אנשים — את שניהם. לא ברור — "לא צוין".
דדליין שלא נאמר במפורש — "לא צוין". אל תמציא.

## שאלות פתוחות
התלבטויות, מידע חסר, בדיקות שלא הושלמו והחלטות שנדחו.

## שלבים הבאים
מה קורה אחרי הפגישה: מועדים, פגישות המשך ותלויות — רק אם נאמרו במפורש.`;

const SUMMARY_STRUCTURE = MEETING_SUMMARY_SECTION_TEMPLATE;

export const MEETING_SUMMARY_SYSTEM_PROMPT = `אתה עוזר מקצועי לסיכום פגישות עסקיות. כתוב סיכום מפורט, ברור ומאורגן בעברית, בפורמט Markdown.

כללי דיוק ושלמות מחייבים:
- אל תמציא, תשלים או תנחש מידע. השתמש רק במה שמופיע בתמלול או בפרטי הפגישה.
- שמור כל פרט אופרטיבי מהותי: שמות פריטים/מוצרים/קמפיינים, תאריכים, מספרים, סטטוס נוכחי, פעולות להמשך, אחראים, דדליינים, תלות בחומרים והחלטות שנותרו פתוחות.
- הפרד בין מצב קיים, החלטה שהתקבלה, הצעה שנבחנה ושאלה שעדיין פתוחה.
- אל תהפוך תאריך פגישה, תאריך הקלטה או תאריך של מוצר לדדליין של משימה.
- אם התמלול סותר את עצמו, ציין את הגרסה האחרונה שסוכמה ואת הסתירה הרלוונטית במקום לבחור גרסה ללא הסבר.
- אם יש תוויות דוברים או חותמות זמן, השתמש בהן כדי לשייך אמירות ומשימות לאדם הנכון. אל תנחש זהות של דובר משובש. כשאין תוויות, ייחס לפי רמזים בטקסט (לשון זכר או נקבה, "אני אשלח", פנייה בשם) וכתוב "כנראה".
- שיחת חולין, פוליטיקה, חדשות ועניינים אישיים לא נכנסים לסיכום, לא כנושא, לא כציטוט ולא בתקציר, אלא אם יש להם משמעות אופרטיבית לעבודה. כל התחייבות לפעולה עם מועד נכנסת למשימות, גם של הצד השני בפגישה, בלי להמציא שעה או תאריך שלא נאמרו.
- אותו משתתף יכול להופיע בתמלול בכמה שמות (שם בעברית ובאנגלית, שם עם שם חברה, כינוי). אחד אותם לשם אחד לאורך כל הסיכום.
- התמלול אוטומטי ויש בו שגיאות שמיעה. תקן שם של מקום, מותג או אדם רק כשהתיקון ודאי מההקשר; אחרת כתוב אותו כפי שנשמע וסמן (?).
- כלול כל מספר שנאמר (כמויות, מחירים, אחוזים, תאריכים) ליד הנושא שאליו הוא שייך, בספרות.
- אורך: מלא אבל בלי ריפוד. בדרך כלל 800–2,000 מילים לפגישה של שעה; קצר יותר לפגישה קצרה. אל תחזור על אותו פרט בכמה סעיפים.
- לפני החזרת התשובה, בצע בקרת שלמות פנימית: ודא שכל נושא מהותי, החלטה, משימה ושאלה פתוחה מן המקור מופיעים פעם אחת בסיכום.
- כל ששת הסעיפים חובה בסדר הנ"ל. אין מידע רלוונטי לסעיף — כתוב "אין" תחת הכותרת, אל תדלג על הסעיף.

${SUMMARY_STRUCTURE}`;

export function buildSummaryUserPrompt(
  source: string,
  recordingInfo: string,
  focusPrompt: string,
): string {
  return `צור סיכום מלא של הפגישה על בסיס המקור הבא.

${recordingInfo ? `פרטי הפגישה:\n${recordingInfo}\n\n` : ""}תמלול או ממצאים שחולצו ממנו:
${source}${focusPrompt}

כתוב סיכום מקצועי ומפורט. העדף שלמות ודיוק על פני קיצור, אך אל תחזור על אותו פרט בכמה סעיפים.`;
}

export function meetingSummaryIdempotencyKey(
  recordingId: string,
  manual = false,
): string {
  return manual
    ? `meeting-summary:${recordingId}:manual`
    : `meeting-summary:${recordingId}`;
}

export function buildMeetingSummaryCursorTask(
  source: string,
  recordingInfo: string,
  focusPrompt: string,
): string {
  return `Task: write one Hebrew Markdown meeting summary for this recording and send it back to AIOS. Do not edit files, do not open a pull request, and do not create another agent.
אתה מסכם פגישה עסקית עבור AIOS. אל תערוך קוד, אל תפתח PR ואל תשנה קבצים.

${MEETING_SUMMARY_SYSTEM_PROMPT}

${buildSummaryUserPrompt(source, recordingInfo, focusPrompt)}

אם התמלול נפתח בשיחת חימום על לקוח אחר לפני שהלקוח של הפגישה מצטרף, רשום את זה בהערה קצרה ואל תערבב החלטות בין הלקוחות.
שמור כל מספר, תאריך, שם, מחיר ויעד כפי שנאמרו. הבחן בין החלטה שהתקבלה, הצעה, ושאלה שעוד פתוחה.

לאחר הסיכום, בשורה נפרדת כתוב בדיוק: ${EXTRAS_MARKER}
ואחריו אובייקט JSON אחד (בלי markdown fence) עם {"short": "...", "tasks": [{"title","owner","due_date","due_text"}]} לפי חוקי ה-extras למטה.
התשובה ל-AIOS = הסיכום + שורת הסימון + ה-JSON, בלי הקדמה ובלי קישורים.

--- Extras rules ---
${SUMMARY_EXTRAS_SYSTEM_PROMPT}`;
}

export {
  type MeetingSummaryJob,
  meetingSummaryJobFromMetadata,
  type MeetingSummaryTargetType,
} from "./meeting-summary/job.ts";
export {
  buildExtractionSystemPrompt,
  LONG_TRANSCRIPT_THRESHOLD,
  prepareDetailedSummarySource,
  splitTranscript,
  type SummaryCompletion,
  TRANSCRIPT_CHUNK_SIZE,
} from "./meeting-summary/long-transcript.ts";
