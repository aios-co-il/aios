import {
  OWN_PHONE,
  signOwnReminder,
} from "../../_shared/claude-byo/reminder-proof.ts";
import { resolveRecipient } from "../../_shared/client-send/recipient.ts";
import { isClientSide } from "../../_shared/client-send/rules.ts";
import { isValidCron } from "../../_shared/cron-next.ts";
import { loadManusLines } from "../../_shared/staff-alert/lines.ts";
import { memberOwnPhone } from "../../_shared/staff-alert/member-phone.ts";
import type {
  ToolExecutionContext,
  ToolWhatsAppNotify,
} from "../tool-context.ts";
import { signedReminderNotify } from "./own-claude-notify.ts";
import type { RecurringSchedule } from "./recurring-schedule.ts";
import type { ReminderKind } from "./reminder-kind.ts";
import type { CreateAgentTaskArgs } from "./task-creation.ts";

const RINGING =
  "תזכורת שמצלצלת בטלפון אפשר לבקש בשיחה קולית באפליקציית הטלפון.";
const NO_TIME =
  "התזכורת לא נשמרה: חסרה שעה, ובלי שעה היא לא תגיע. שאלי את המשתמש מתי להזכיר, ואל תגידי שהוגדרה תזכורת.";
const NO_PHONE = `התזכורת לא נשמרה: אין במערכת מספר וואטסאפ של המשתמש בארגון הזה, ולכן היא לא תגיע. אמרי זאת, ושמנהל הארגון יכול להוסיף את המספר. ${RINGING}`;
const NO_LINE = `התזכורת לא נשמרה: לארגון אין קו וואטסאפ ראשי מחובר, ולכן היא לא תגיע. אמרי זאת. ${RINGING}`;
const CLIENT_PHONE = `התזכורת לא נשמרה: המספר של המשתמש רשום בארגון ככרטיס לקוח ולא כאיש צוות, והמערכת לא שולחת תזכורות ללקוחות. אמרי זאת, ושמנהל הארגון יכול לרשום את המספר בכרטיס העובד. ${RINGING}`;
const ARRIVES = ` התזכורת תגיע למשתמש בהודעת וואטסאפ, עד כחמש דקות אחרי השעה. אמרי שהיא תגיע בוואטסאפ, כי היא לא מצלצלת בטלפון. ${RINGING}`;
const AGENT_WORK =
  ' שימי לב: זו נשמרה כעבודה לסוכן ולא תישלח למשתמש כהודעה. אם המשתמש ביקש שתזכירי לו, בטלי אותה עם cancel_agent_task וצרי מחדש עם task_skills ["reminder"].';

export type ReminderDestination =
  | {
      /** Where the reminder is delivered, stored with the task. */
      notify?: ToolWhatsAppNotify | null;
      /** The person's own phone, when the reminder goes there. */
      phone?: string;
      /** What the model adds about the delivery. */
      note?: string;
    }
  | { refusal: string };

type Reminder = Pick<
  CreateAgentTaskArgs,
  "scheduled_at" | "cron_expression"
> & { text: string; recurring: RecurringSchedule | null };

/**
 * Where a new task's reminder goes. One asked in a WhatsApp chat goes back to that chat. One typed
 * in the AIOS chat, or asked from a person's own Claude, is refused when it has no time or nowhere
 * to arrive, so it is never reported as set and then lost.
 */
export async function reminderDestination(
  context: ToolExecutionContext,
  kind: ReminderKind,
  reminder: Reminder,
): Promise<ReminderDestination> {
  const { waNotify, callerPhone, actorUserId } = context;
  const fromOwnClaude = waNotify?.surface === "own_claude";
  if (
    kind === "none" ||
    !actorUserId ||
    (!fromOwnClaude && (waNotify || callerPhone))
  ) {
    return {
      notify: await signedReminderNotify(waNotify, context, reminder.text),
    };
  }
  if (kind === "agent_work") {
    return { notify: null, note: AGENT_WORK };
  }
  if (!hasTime(reminder)) {
    return { refusal: NO_TIME };
  }
  return fromOwnClaude
    ? { notify: await signedReminderNotify(waNotify, context, reminder.text) }
    : await ownPhoneDestination(context, actorUserId, reminder.text);
}

/** The person's own phone in this org, reached from its Carmen line (run-agent-task). */
async function ownPhoneDestination(
  { supabase, tenantId }: ToolExecutionContext,
  userId: string,
  message: string,
): Promise<ReminderDestination> {
  const phone = await memberOwnPhone(supabase, tenantId, userId);
  if (!phone) {
    return { refusal: NO_PHONE };
  }
  // The guard that the send passes later: a phone it takes for a client's gets no reminder.
  const recipient = await resolveRecipient(supabase, {
    tenantId,
    channel: "whatsapp",
    address: phone,
    groupId: null,
  });
  if (recipient && isClientSide(recipient)) {
    return { refusal: CLIENT_PHONE };
  }
  const { primary } = await loadManusLines(supabase, tenantId);
  if (primary.length === 0) {
    return { refusal: NO_LINE };
  }
  return {
    notify: {
      surface: OWN_PHONE,
      tenant_id: tenantId,
      connection_user_id: userId,
      chat_id: OWN_PHONE,
      is_group: false,
      proof: await signOwnReminder({
        tenantId,
        userId,
        chatId: OWN_PHONE,
        message,
      }),
    },
    phone,
    note: ARRIVES,
  };
}

/** Whether the dispatcher will ever run it at a time the person gave: a date, or a repeating cron that comes round. */
function hasTime({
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
