import { z } from "npm:zod@3.25.76";
import {
  optionalToolNumberSchema,
  optionalToolTextSchema,
  toolInputObjectSchema,
} from "../tool-input-schemas.ts";
import type { ToolExecutionContext } from "../tool-context.ts";
import {
  loadRingState,
  NO_USER,
  notSaved,
  phoneNotes,
} from "./phone-ring-state.ts";
import { ringUserId } from "./phone-ring-user.ts";
import { PHONE_RING_SOUND_KEYS, soundName } from "./phone-ring-sounds.ts";

const MAX_MINUTES_BEFORE = 24 * 60;
const MAX_TITLE = 100;

const inputSchema = toolInputObjectSchema.pipe(
  z.object({
    minutes_before: optionalToolNumberSchema,
    meetings: z.enum(["all", "video", "zoom"]),
    title_contains: optionalToolTextSchema,
    sound: z.enum(["", ...PHONE_RING_SOUND_KEYS]).nullish(),
  }),
);

/**
 * A standing rule on the caller's own phone: ring some minutes before every meeting in the calendar
 * on that phone. The phone reads its calendar itself (PhoneCalendar.kt), so a moved or cancelled
 * meeting is followed, and AIOS needs no calendar connection of that person.
 */
export async function executeRingBeforeMeetings(
  args: Record<string, unknown>,
  context: ToolExecutionContext,
  now = new Date(),
) {
  const parsed = inputSchema.safeParse(args);
  if (!parsed.success) {
    return { error: `הכלל לא נשמר: ${parsed.error.issues[0]?.message}` };
  }
  const { supabase, tenantId } = context;
  const userId = await ringUserId(context);
  if (!userId) {
    return { error: NO_USER };
  }
  const state = await loadRingState(context, userId);
  const phone = phoneNotes(state, { needsCalendar: true }, now);
  if ("refusal" in phone) {
    return notSaved(phone.refusal);
  }
  const { meetings, sound } = parsed.data;
  const { data, error } = await supabase
    .from("phone_meeting_rules")
    .upsert(
      {
        tenant_id: tenantId,
        user_id: userId,
        meetings,
        minutes_before: Math.min(
          Math.max(Math.round(parsed.data.minutes_before ?? 0), 0),
          MAX_MINUTES_BEFORE,
        ),
        title_contains: (parsed.data.title_contains ?? "")
          .trim()
          .slice(0, MAX_TITLE),
        sound: sound || null,
      },
      {
        onConflict: "tenant_id,user_id,meetings,title_contains,minutes_before",
      },
    )
    .select("id, minutes_before, meetings, title_contains, sound")
    .single();
  if (error) {
    throw error;
  }
  return {
    success: true,
    ...data,
    sound: soundName(data.sound),
    calendar:
      "היומן שמסונכרן לטלפון של המשתמש, למשל Google או Outlook. פגישה שזזה או בוטלה מתעדכנת לבד.",
    other_rules: state.rules.filter((rule) => rule.id !== data.id),
    notes: phone.notes,
  };
}
