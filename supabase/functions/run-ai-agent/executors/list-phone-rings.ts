import type { ToolExecutionContext } from "../tool-context.ts";
import { soundName } from "./phone-ring-sounds.ts";
import {
  israelLabel,
  loadRingState,
  NO_USER,
  phoneNotes,
} from "./phone-ring-state.ts";
import { ringUserId } from "./phone-ring-user.ts";

/** The caller's own rings and meeting rules, and whether a phone of theirs will sound them. */
export async function executeListPhoneRings(
  _args: Record<string, unknown>,
  context: ToolExecutionContext,
  now = new Date(),
) {
  const userId = await ringUserId(context);
  if (!userId) {
    return { error: NO_USER };
  }
  const state = await loadRingState(context, userId);
  const phone = phoneNotes(
    state,
    { needsCalendar: state.rules.length > 0 },
    now,
  );
  return {
    reminders: state.reminders.map((ring) => ({
      id: ring.id,
      text: ring.text,
      rings_at_israel: ring.rings_at
        ? israelLabel(ring.rings_at)
        : "למשימה אין כרגע שעה, ולכן לא יצלצל",
      sound: soundName(ring.sound),
      for_task: ring.task_id !== null,
    })),
    meeting_rules: state.rules.map((rule) => ({
      ...rule,
      sound: soundName(rule.sound),
    })),
    notes: [
      ...("notes" in phone ? phone.notes : [phone.refusal]),
      "תזכורות שנקבעו בתוך האפליקציה עצמה (set_reminder) שמורות רק בטלפון ולא מופיעות כאן.",
    ],
  };
}
