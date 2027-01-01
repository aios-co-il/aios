import type { RingContext } from "./phone-ring-state.ts";

const UNIQUE_VIOLATION = "23505";

export type RingRow = {
  text: string;
  task_id: string | null;
  ring_at: string | null;
  minutes_before: number;
  sound: string | null;
};

/**
 * Asking again for the same ring changes its words and sound, so it never rings twice. An update
 * and then an insert, since an upsert can't name the partial index that keeps an open ring single
 * (uq_phone_reminders_open). Losing to the same ask made at once ends in the update.
 */
export async function saveRing(
  row: RingRow,
  context: RingContext,
  userId: string,
): Promise<string> {
  const open = await updateOpenRing(row, context, userId);
  if (open) {
    return open;
  }
  const { data, error } = await context.supabase
    .from("phone_reminders")
    .insert({ ...row, tenant_id: context.tenantId, user_id: userId })
    .select("id")
    .single();
  const existing =
    error?.code === UNIQUE_VIOLATION
      ? await updateOpenRing(row, context, userId)
      : null;
  if (existing) {
    return existing;
  }
  if (error) {
    throw error;
  }
  return data.id;
}

/** The id of the same ring when it is already open, after giving it the new words and sound. */
async function updateOpenRing(
  row: RingRow,
  { supabase, tenantId }: RingContext,
  userId: string,
): Promise<string | null> {
  const same = supabase
    .from("phone_reminders")
    .update({ text: row.text, sound: row.sound })
    .eq("tenant_id", tenantId)
    .eq("user_id", userId)
    .is("cancelled_at", null)
    .eq("minutes_before", row.minutes_before);
  const timed = row.ring_at
    ? same.eq("ring_at", row.ring_at)
    : same.is("ring_at", null);
  const { data, error } = await (
    row.task_id
      ? timed.eq("task_id", row.task_id)
      : timed.is("task_id", null).eq("text", row.text)
  ).select("id");
  if (error) {
    throw error;
  }
  return data[0]?.id ?? null;
}

/** A ring whose time has passed would sound at once on the phone. */
export async function cancelRing(
  id: string,
  { supabase, tenantId }: RingContext,
  userId: string,
) {
  const { error } = await supabase
    .from("phone_reminders")
    .update({ cancelled_at: new Date().toISOString() })
    .eq("id", id)
    .eq("tenant_id", tenantId)
    .eq("user_id", userId);
  if (error) {
    throw error;
  }
}
