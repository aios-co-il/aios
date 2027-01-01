import { z } from "npm:zod@3.25.76";
import type { ToolExecutionContext } from "../tool-context.ts";

export type RingContext = Pick<
  ToolExecutionContext,
  "supabase" | "tenantId" | "actorUserId"
>;

const stateSchema = z.object({
  reminders: z.array(
    z.object({
      id: z.string(),
      task_id: z.string().nullable(),
      text: z.string(),
      sound: z.string().nullable(),
      rings_at: z.string().nullable(),
    }),
  ),
  rules: z.array(
    z.object({
      id: z.string(),
      minutes_before: z.number(),
      meetings: z.enum(["all", "video", "zoom"]),
      title_contains: z.string(),
      sound: z.string().nullable(),
    }),
  ),
  phones: z.array(
    z.object({
      app: z.string(),
      app_version: z.string(),
      calendar_allowed: z.boolean(),
      sounds_allowed: z.boolean(),
      synced_at: z.string(),
    }),
  ),
});

export type PhoneRingState = z.infer<typeof stateSchema>;

export const NO_USER =
  "לא בוצע: לא זוהה המשתמש שמבקש, וצלצולים נקבעים ומוצגים רק בטלפון של מי שמבקש. אם הוא איש צוות, מנהל הארגון יכול לרשום את מספר הוואטסאפ שלו בכרטיס העובד.";

/** The app fetches the rings every five minutes; an idle phone may space that out (RingSyncReceiver.kt). */
const SYNC_MINUTES = 10;
export const QUIET_PHONE_MS = 30 * 60_000;

const NO_PHONE =
  "אף טלפון של המשתמש לא מושך עדיין צלצולים מהמערכת. צריך את אפליקציית AIOS לאנדרואיד בגרסה האחרונה, ולפתוח אותה פעם אחת כשהוא מחובר.";

/** The answer to a ring or a rule that no phone would sound, so nothing was saved. */
export function notSaved(refusal: string): { error: string } {
  return {
    error: `לא נשמר: ${refusal} אמרי זאת, והציעי בינתיים תזכורת בוואטסאפ (create_agent_task עם task_skills ["reminder"]).`,
  };
}

/** The caller's own rings, meeting rules and phones in this org. */
export async function loadRingState(
  { supabase, tenantId }: Pick<RingContext, "supabase" | "tenantId">,
  userId: string,
): Promise<PhoneRingState> {
  const { data, error } = await supabase.rpc("phone_ring_state", {
    p_tenant_id: tenantId,
    p_user_id: userId,
  });
  if (error) {
    throw error;
  }
  return stateSchema.parse(data);
}

/**
 * What the model must tell the person about the phone, or a refusal when no phone would ring.
 * The first phone is the one that rings for this org, so it speaks for all of them.
 */
export function phoneNotes(
  state: PhoneRingState,
  ring: { at?: Date | null; needsCalendar?: boolean },
  now: Date,
): { refusal: string } | { notes: Array<string> } {
  const phone = state.phones[0];
  if (!phone) {
    return { refusal: NO_PHONE };
  }
  const notes: Array<string> = [];
  if (now.getTime() - Date.parse(phone.synced_at) > QUIET_PHONE_MS) {
    notes.push(
      `הטלפון לא התחבר למערכת מאז ${israelLabel(phone.synced_at)}. הצלצול ייקלט בו רק כשיתחבר שוב.`,
    );
  }
  if (ring.at && ring.at.getTime() - now.getTime() < SYNC_MINUTES * 60_000) {
    notes.push(
      `צלצול חדש מגיע לטלפון תוך עד ${SYNC_MINUTES} דקות, ולכן הצלצול הזה עלול לאחר בכמה דקות.`,
    );
  }
  if (!phone.sounds_allowed) {
    notes.push(
      "ההתראות של האפליקציה כבויות בטלפון, ולכן לא יהיה צלצול עד שיפעילו אותן בהגדרות הטלפון.",
    );
  }
  if (ring.needsCalendar && !phone.calendar_allowed) {
    notes.push(
      "בטלפון תופיע הודעה שמבקשת לאשר לאפליקציה לקרוא את היומן. עד שהמשתמש יאשר, הכלל לא יצלצל.",
    );
  }
  return { notes };
}

/** A time as the person reads it, in Israel. */
export function israelLabel(at: string | Date): string {
  return new Date(at).toLocaleString("he-IL", {
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jerusalem",
  });
}
