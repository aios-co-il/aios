/**
 * The model prompt for one group window. Speakers appear only as "לקוח",
 * "צוות" or "לא מזוהה", phone numbers in message text are masked, and the
 * prompt is bounded (the newest messages win), so a call stays around 2-3K
 * tokens. Each line carries its message's place in the window (#n), which
 * the model's items and contact claim name (shownMessage).
 */
import { APP_TIME_ZONE } from "../../../_shared/calendarTimeZone.ts";
import { CONTACT_UPDATE_TYPES } from "../../../_shared/client-card/sources.ts";
import type { CardEntry } from "./card-entries.ts";
import { clamp } from "./clamp.ts";
import { CONTACT_TENSES, DIGEST_ITEM_TYPES } from "./digest.ts";
import type { GroupWindow, Speaker, WindowMessage } from "./windows.ts";

const MAX_LINE_CHARS = 280;
const MAX_TRANSCRIPT_CHARS = 6_000;
const MAX_CARD_LINES = 10;
const PHONE = /(?:\+?972[\s-]?|\b0)[2-9](?:[\s-]?\d){7,8}\b/g;
const SPEAKER_LABEL_HE: Record<Speaker, string> = {
  client: "לקוח",
  staff: "צוות",
  unknown: "לא מזוהה",
};

/** The prompt asking for {material, update_text, items[]}. */
export function digestPrompt(
  window: GroupWindow,
  today: Array<CardEntry>,
): string {
  const card = today
    .slice(-MAX_CARD_LINES)
    .map((entry) => `- ${clamp(maskPhones(entry.content), 200)}`);
  return [
    "את מנהלת השיווק כרמן. לפנייך הודעות מקבוצת הוואטסאפ של הלקוח",
    `"${window.clientName}" מאז העדכון האחרון בכרטיס הלקוח.`,
    "לכרטיס נכנסים רק אירועים אמיתיים, מאחד הסוגים האלה:",
    "- meeting: פגישה או שיחת טלפון עם הלקוח שכבר התקיימה.",
    "- work_done: עבודה שהצוות כבר ביצע, כמו קריאייטיב או דף חדש שהוכן או עלה, או שינוי משמעותי בקמפיין (הועלה, נעצר, תקציב שונה).",
    "- client_decision: החלטה של הלקוח שיש לה תוכן, כמו לעצור קמפיין, לשנות תקציב או לבחור כיוון.",
    "- weekly_update: עדכון שבועי או דוח תוצאות שבועי שהצוות שלח ללקוח, המסכם את השבוע.",
    "לא נכנסים לכרטיס:",
    "- מספרים בודדים באמצע השבוע, שאינם עדכון שבועי: עלות לליד, כמות לידים או רכישות, הוצאה, תוצאות ביניים.",
    '- אישור קצר בלי תוכן, כמו "מאושר", "אישרתי" או "אפשר להתקדם".',
    "- שאלות, גם אם כבר נענו, ותשובות עליהן.",
    "- תוכניות והבטחות שעוד לא בוצעו, קבצים וחשבוניות, הודעות מערכת, שיחת חולין, תודות ותיאום שעות.",
    "material הוא true רק אם יש לפחות אירוע אחד כזה. בספק, material הוא false.",
    "update_text מתאר רק את האירועים האלה. מספרים מופיעים בו רק מתוך עדכון שבועי, העיקריים בלבד.",
    "בקשה או תלונה של הלקוח שעוד לא טופלה: רשמי ב-items בסוג request או complaint; היא לבדה אינה material.",
    "אל תחזרי על מה שכבר רשום היום בכרטיס, אל תצייני מספרי טלפון",
    'ואל תמציאי פרטים. כתבי "הלקוח" או "הצוות", לא שמות.',
    'הודעות של שולח "לא מזוהה" אל תייחסי ללקוח ולא לצוות.',
    "",
    "רשום היום בכרטיס:",
    ...(card.length ? card : ["- אין"]),
    "",
    "ההודעות:",
    ...transcriptLines(window.messages).lines,
    "",
    'אם הודעה מדווחת על שיחת טלפון או פגישה עם הלקוח (למשל "בהמשך לפגישתנו", "דיברנו בטלפון"),',
    "החזירי ב-contact את מספר השורה שלה (#), את הסוג (call לשיחה, meeting לפגישה) ואת הזמן:",
    'past אם כבר התקיימה, planned אם היא מתוכננת או מוצעת ("נדבר מחר", "נקבע פגישה"), question אם שואלים עליה.',
    "אחרת contact הוא null.",
    "",
    "החזירי JSON בלבד במבנה:",
    `{"material": true/false, "update_text": "שורה אחת בעברית עד 300 תווים", "items": [{"type": "${DIGEST_ITEM_TYPES.join("|")}", "text": "עד 200 תווים", "line": מספר השורה (#) של ההודעה}], "contact": null או {"line": מספר, "kind": "${CONTACT_UPDATE_TYPES.join("|")}", "tense": "${CONTACT_TENSES.join("|")}", "text": "תיאור קצר של השיחה או הפגישה, עד 200 תווים"}}`,
  ].join("\n");
}

/** Phone numbers in free text replaced by a placeholder. */
export function maskPhones(text: string): string {
  return text.replace(PHONE, "[טלפון]");
}

/**
 * One line per message (#n is its place in the window), newest kept when the
 * transcript is too long; `from` is the index of the oldest message shown,
 * so a model claim can only name a line the prompt showed (contact.ts).
 */
export function transcriptLines(messages: Array<WindowMessage>): {
  lines: Array<string>;
  from: number;
} {
  const lines: Array<string> = [];
  let size = 0;
  let from = messages.length;
  for (let i = messages.length - 1; i >= 0; i--) {
    const message = messages[i];
    const line = `#${i + 1} [${when(message.at)}] ${SPEAKER_LABEL_HE[message.speaker]}: ${clamp(maskPhones(message.text), MAX_LINE_CHARS)}`;
    if (size + line.length > MAX_TRANSCRIPT_CHARS) {
      break;
    }
    lines.unshift(line);
    size += line.length;
    from = i;
  }
  return { lines, from };
}

/** The message a model's line number (#n) names, if the prompt showed it. */
export function shownMessage(
  window: GroupWindow,
  line: number,
): WindowMessage | undefined {
  const index = line - 1;
  return index >= transcriptLines(window.messages).from
    ? window.messages[index]
    : undefined;
}

/** Day.month hour:minute in Israel time. */
function when(iso: string): string {
  return new Date(iso).toLocaleString("he-IL", {
    timeZone: APP_TIME_ZONE,
    day: "numeric",
    month: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
}
