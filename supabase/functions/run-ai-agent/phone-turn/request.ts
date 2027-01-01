/**
 * What a run-ai-agent request says about the phone it came from. The Android app sends, with
 * each typed message, the tools its live call already has (ReminderTools.kt, OpenApp.kt, …) and,
 * on the next round, what each one answered. The phone runs them; the server only picks one, so a
 * forged field can do no more than show its own sender a wrong answer.
 */
import { z } from "npm:zod@3.25.76";

/** The live call's tools that a typed message may use too, in the names the app gives them. */
export const PHONE_TOOLS = [
  "set_reminder",
  "cancel_reminder",
  "set_reminder_sound",
  "open_app",
  "open_file",
  "print_file",
  "navigate",
  "turn_on_gps",
  "tidy_phone",
  "share_call_recording",
  "find_contact",
  "call_phone",
  "media_control",
] as const;
export type PhoneToolName = (typeof PHONE_TOOLS)[number];

/** Rounds of phone steps one message may take: a contact, a sound, a retry and an answer fit. */
export const MAX_STEPS = 6;
/** The most steps the app sends back (`MAX_STEPS` in TypedPhoneTurn.kt): one round may hold several. */
const MAX_SENT_STEPS = 12;

const toolSchema = z.object({
  name: z.enum(PHONE_TOOLS),
  description: z.string().max(1_500),
  parameters: z.record(z.unknown()),
});

/** Cut, not refused: a step that was done must stay known, however long its text. */
const stepText = z.string().transform((text) => text.slice(0, 2_000));

const stepSchema = z.object({
  name: z.enum(PHONE_TOOLS),
  arguments: stepText,
  output: stepText,
});

const phoneSchema = z.object({
  tools: z.array(z.unknown()).max(20),
  steps: z.array(stepSchema).max(MAX_SENT_STEPS).default([]),
  follow_up: z.boolean().default(false),
});

export type PhoneTool = z.output<typeof toolSchema>;
export type PhoneStep = z.output<typeof stepSchema>;
/** What the phone did for a message whose rest goes on to the full brain (RunState.phoneSteps). */
export type DoneSteps = Array<PhoneStep> | undefined;
export type PhoneRequest = {
  tools: Array<PhoneTool>;
  /** What this message already did on the phone, in order. */
  steps: Array<PhoneStep>;
  /** The chat's last answer came from here, so "כן" or "בשמונה" may belong to it. */
  followUp: boolean;
};

/** The request's phone, or null when it came from anywhere else or names no tool known here. */
export function phoneRequestOf(body: unknown): PhoneRequest | null {
  const sent = z.object({ phone: z.unknown() }).safeParse(body).data?.phone;
  if (sent === undefined || sent === null) {
    return null;
  }
  const phone = phoneSchema.safeParse(sent);
  if (!phone.success) {
    console.warn("[phone] unreadable phone field", phone.error.issues[0]);
    return null;
  }
  // A newer app may name tools this server does not know: they are left out.
  const tools = phone.data.tools.flatMap((tool) => {
    const known = toolSchema.safeParse(tool);
    return known.success ? [known.data] : [];
  });
  return tools.length > 0
    ? { tools, steps: phone.data.steps, followUp: phone.data.follow_up }
    : null;
}

/** What people write when they mean the phone; the exact words keep "מפתח" and "שירות" out. */
const PHONE_WORDS = [
  // A person's number: "מה הטלפון של דנה?", "יש לך את הנייד שלו?". "הטלפון שלי" stays out.
  /(?:טלפון|פלאפון|נייד|סלולרי|מספר) של(?:ו|ה|הם|הן)?(?![א-ת])/,
  /(?:של מי|מי זה) (?:ה?מספר|ה?טלפון|[+0]\d)/,
  /(?:phone|mobile|cell)(?: number)? (?:of|for)\b|['’]s (?:phone|mobile|cell|number)\b|\b(?:contacts?|directions|wake me)\b/i,
  /מתקשרים ל|(?<![א-ת])[תל]?טלפני?(?![א-ת])|(?:להעיר|העירי) אותי|לשכוח|שלא אשכח/,
  /(?<![א-ת])ת?י?קחי? אותי|איך (?:אני )?(?:מגיע|נוסע)/,
  /תזכיר|תזכור|הזכיר|תתריע|להתריע|התרא|צלצ|תעיר|חייג|תתקשר|התקשר|אנשי? (?:ה)?קשר|הקלט|תמלל|תמלול/,
  /נגן|לנגן|מוזיקה|פודקאסט|עצור|תעצר|ווליום|תגביר|הגביר|תנמיכ|הנמי[כך]|ספוטיפיי/,
  /(?<![א-ת])ו?[תל]?פתחי?(?![א-ת])/,
  /(?<![א-ת])ו?[הלב]?שיר(?:ים)?(?![א-ת])/,
  /נווט|ניווט|תובילי|(?<![א-ת])[ובל]{0,2}ווי+ז(?![א-ת])|גוגל מ(?:פות|אפ)|ג'?י ?פי ?א?ס|תדליקי? (?:את )?ה?מיקום|הדליקי? (?:את )?ה?מיקום/,
  /(?:קובץ|קבצים|מסמך|מסמכים).*טלפון|טלפון.*(?:קובץ|קבצים|מסמך|מסמכים)|שהורדתי|(?<![א-ת])[במ]?ה?הורדות(?![א-ת])/,
  /דפיס|הדפס/,
  /כפיל|כפול|גלריה|תמונות (?:ש?ב|של ה)טלפון/,
  /\b(?:remind(?:ers?)?|alarm|spotify|waze|open|call|play|pause|resume|music|volume|navigate|gps|google maps?|duplicates?|print)\b/i,
];

/** Whether the phone's tools may be what the message asks for; the model then decides. */
export function maybeForPhone(message: string, phone: PhoneRequest): boolean {
  return (
    phone.followUp ||
    phone.steps.length > 0 ||
    PHONE_WORDS.some((words) => words.test(message))
  );
}
