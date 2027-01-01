import { z } from "npm:zod@3.25.76";
import {
  optionalToolNumberSchema,
  optionalToolTextSchema,
  toolInputObjectSchema,
} from "../tool-input-schemas.ts";
import type { ToolExecutionContext } from "../tool-context.ts";
import {
  israelLabel,
  loadRingState,
  NO_USER,
  notSaved,
  phoneNotes,
  type PhoneRingState,
} from "./phone-ring-state.ts";
import { PHONE_RING_SOUND_KEYS, soundName } from "./phone-ring-sounds.ts";
import { cancelRing, type RingRow, saveRing } from "./phone-ring-rows.ts";
import { findRingTask } from "./phone-ring-task.ts";
import { ringUserId } from "./phone-ring-user.ts";

const MAX_TEXT = 300;
const MAX_MINUTES_BEFORE = 7 * 24 * 60;
/** A ring for "now" may reach the tool a moment after its time. */
const LATE_MS = 2 * 60_000;

/** Date.parse turns February 30 into March 2. */
const ISO_TIME = z.string().datetime({ offset: true });

const inputSchema = toolInputObjectSchema.pipe(
  z.object({
    text: optionalToolTextSchema,
    ring_at: optionalToolTextSchema,
    task: optionalToolTextSchema,
    minutes_before: optionalToolNumberSchema,
    sound: z.enum(["", ...PHONE_RING_SOUND_KEYS]).nullish(),
  }),
);

/**
 * A reminder that rings on the caller's own phone (the AIOS app), at a set time or at the time of
 * one of their tasks. A task's ring follows the task: it moves with it and stops when it is closed.
 */
export async function executeRingPhoneReminder(
  args: Record<string, unknown>,
  context: ToolExecutionContext,
  now = new Date(),
) {
  const parsed = inputSchema.safeParse(args);
  if (!parsed.success) {
    return { error: `הצלצול לא נשמר: ${parsed.error.issues[0]?.message}` };
  }
  const input = parsed.data;
  const userId = await ringUserId(context);
  if (!userId) {
    return { error: NO_USER };
  }
  const phone = phoneNotes(await loadRingState(context, userId), {}, now);
  if ("refusal" in phone) {
    return notSaved(phone.refusal);
  }
  const row = await ringRow(input, context, now);
  if ("error" in row) {
    return row;
  }
  const id = await saveRing(row, context, userId);
  const answer = savedAnswer(id, await loadRingState(context, userId), now);
  if ("error" in answer) {
    await cancelRing(id, context, userId);
  }
  return answer;
}

/** What to save, or why it can't ring. */
async function ringRow(
  input: z.infer<typeof inputSchema>,
  context: ToolExecutionContext,
  now: Date,
): Promise<RingRow | { error: string }> {
  const task = input.task ? await findRingTask(input.task, context) : null;
  if (task && "error" in task) {
    return task;
  }
  const at = input.ring_at ? Date.parse(input.ring_at) : null;
  if (
    at !== null &&
    // The schema lets an offset like +99:99 through, which has no moment.
    (Number.isNaN(at) || !ISO_TIME.safeParse(input.ring_at).success)
  ) {
    return {
      error: "הצלצול לא נשמר: ring_at צריך להיות תאריך ושעה ב-ISO UTC.",
    };
  }
  if (at !== null && at < now.getTime() - LATE_MS) {
    return {
      error: `הצלצול לא נשמר: הזמן שנשלח (${israelLabel(new Date(at))} שעון ישראל) כבר עבר. עכשיו ${now.toISOString()} ב-UTC. חשבי את ring_at מחדש, ואם המשתמש ביקש שעה שעברה שאלי מתי להזכיר.`,
    };
  }
  if (at === null && !task?.hasTime) {
    return {
      error: task
        ? `הצלצול לא נשמר: למשימה "${task.title}" אין שעה. שאלי מתי לצלצל, וקראי שוב עם ring_at.`
        : "הצלצול לא נשמר: חסרה שעה. שאלי מתי לצלצל.",
    };
  }
  const before = Math.round(input.minutes_before ?? 0);
  if (at !== null && before > 0) {
    return {
      error:
        "הצלצול לא נשמר: ring_at הוא הרגע שבו הטלפון מצלצל. הפחיתי ממנו את הדקות, וקראי שוב בלי minutes_before.",
    };
  }
  const text = (input.text || task?.title || "").trim().slice(0, MAX_TEXT);
  if (!text) {
    return { error: "הצלצול לא נשמר: חסר על מה להזכיר (text)." };
  }
  return {
    text,
    task_id: task?.id ?? null,
    ring_at: at === null ? null : new Date(at).toISOString(),
    minutes_before: Math.min(Math.max(before, 0), MAX_MINUTES_BEFORE),
    sound: input.sound || null,
  };
}

/** Answers from what the phone will really get, so a ring that isn't ahead is never confirmed. */
function savedAnswer(id: string, state: PhoneRingState, now: Date) {
  const ring = state.reminders.find((reminder) => reminder.id === id);
  if (!ring?.rings_at || Date.parse(ring.rings_at) < now.getTime() - LATE_MS) {
    return {
      error:
        "הצלצול לא נשמר: הזמן שלו, לפי המשימה, כבר עבר. שאלי מתי לצלצל, וקראי שוב עם ring_at.",
    };
  }
  const phone = phoneNotes(state, { at: new Date(ring.rings_at) }, now);
  return {
    success: true,
    id,
    text: ring.text,
    rings_at_israel: israelLabel(ring.rings_at),
    sound: soundName(ring.sound),
    for_task: ring.task_id !== null,
    notes: "notes" in phone ? phone.notes : [phone.refusal],
  };
}
