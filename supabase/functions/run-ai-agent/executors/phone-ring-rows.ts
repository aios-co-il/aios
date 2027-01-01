import type { RingContext } from "./phone-ring-state.ts";

export type RingRow = {
  text: string;
  task_id: string | null;
  ring_at: string | null;
  minutes_before: number;
  sound: string | null;
};

/**
 * Asking again for the same ring changes its words and sound, so it never rings twice. An update
 * and then an insert, since only open rings count and an upsert can't match on that.
 */
export async function saveRing(
  row: RingRow,
  { supabase, tenantId }: RingContext,
  userId: string,
): Promise<string> {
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
  const { data: updated, error: updateError } = await (
    row.task_id
      ? timed.eq("task_id", row.task_id)
      : timed.is("task_id", null).eq("text", row.text)
  ).select("id");
  if (updateError) {
    throw updateError;
  }
  if (updated[0]) {
    return updated[0].id;
  }
  const { data, error } = await supabase
    .from("phone_reminders")
    .insert({ ...row, tenant_id: tenantId, user_id: userId })
    .select("id")
    .single();
  if (error) {
    throw error;
  }
  return data.id;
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
