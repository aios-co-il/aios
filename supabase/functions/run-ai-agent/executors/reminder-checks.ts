// What a plain reminder needs before it is saved: a time that will come, and words meant for the
// person who gets them, since the text is sent as it is.
import { isValidCron } from "../../_shared/cron-next.ts";
import type { RecurringSchedule } from "./recurring-schedule.ts";
import type { CreateAgentTaskArgs } from "./task-creation.ts";

export type Reminder = Pick<
  CreateAgentTaskArgs,
  "scheduled_at" | "cron_expression"
> & { text: string; recurring: RecurringSchedule | null; now: Date };

/** A reminder for "now" may reach the tool a moment after its time. */
const LATE_MS = 2 * 60_000;

/** A brief about the person ("המשתמש ביקש…") instead of a message to them; "למשתמש החדש" is someone else. */
const BRIEF =
  /המשתמש\s+(ביקש|מבקש|רוצה|צריך)|(להזכיר|להודיע|לשלוח|לדווח)\s+למשתמש(?!ת?\s+ה?(?:חדש|אחר(?!\s+(?:ה?צהריים|כך)))[הת]?(?![א-ת]))|\bthe user\s+(asked|wants|needs)/i;

const NOT_A_MESSAGE =
  'התזכורת לא נשמרה: description נשלח למשתמש מילה במילה, ונשלחה בו הוראה פנימית. קראי שוב לכלי, ובתוך description רק את מה שהמשתמש יקרא, בפנייה אליו (לדוגמה: "להתקשר לאמא").';

/** Why a plain reminder must not be saved as the model sent it, or null when it is fine. */
export function undeliverable(reminder: Reminder): string | null {
  const { recurring, scheduled_at, now, text } = reminder;
  if (BRIEF.test(text)) {
    return NOT_A_MESSAGE;
  }
  const at = scheduled_at ? Date.parse(scheduled_at) : Number.NaN;
  return !recurring && at < now.getTime() - LATE_MS
    ? passed(new Date(at), now)
    : null;
}

/** Whether the dispatcher will ever run it at a time the person gave: a date, or a repeating cron that comes round. */
export function hasTime({
  scheduled_at,
  cron_expression,
  recurring,
}: Reminder): boolean {
  const dated = Boolean(
    scheduled_at && !Number.isNaN(Date.parse(scheduled_at)),
  );
  if (!recurring) {
    return dated;
  }
  const givenCron = Boolean(cron_expression && isValidCron(cron_expression));
  return recurring.next_run !== null && (dated || givenCron);
}

/** The refusal of a time that has passed, with the present in both clocks so the model can convert again. */
function passed(at: Date, now: Date): string {
  return `התזכורת לא נשמרה: הזמן שנשלח (${israelTime(at)} שעון ישראל) כבר עבר. עכשיו ${israelTime(now)} בישראל, שהם ${now.toISOString()} ב-UTC. חשבי את scheduled_at מחדש וקראי שוב לכלי. אם המשתמש באמת ביקש שעה שעברה, שאלי מתי להזכיר.`;
}

function israelTime(time: Date): string {
  return time.toLocaleString("he-IL", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jerusalem",
  });
}
