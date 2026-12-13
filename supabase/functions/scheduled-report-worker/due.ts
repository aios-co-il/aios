// Picking the due schedules: stale locks are released, due rows read, and
// each row is claimed before it runs so two workers never send it twice.
import type { DbClient } from "../_shared/supabase-clients.ts";

/** Releases locks older than 30 minutes, then reads up to 25 due schedules. */
export async function loadDueSchedules(admin: DbClient) {
  const staleLockCutoff = new Date(Date.now() - 30 * 60 * 1000).toISOString();
  await admin
    .from("report_schedules")
    .update({ locked_at: null })
    .lt("locked_at", staleLockCutoff);
  return await admin
    .from("report_schedules")
    .select("*, clients(name, phone, email, whatsapp_group_id)")
    .eq("enabled", true)
    .is("locked_at", null)
    .lte("next_run_at", new Date().toISOString())
    .order("next_run_at")
    .limit(25);
}

/** Locks the schedule for this run; false when another worker has it. */
export async function claimSchedule(
  admin: DbClient,
  scheduleId: string,
): Promise<boolean> {
  const { data: claimed } = await admin
    .from("report_schedules")
    .update({ locked_at: new Date().toISOString() })
    .eq("id", scheduleId)
    .is("locked_at", null)
    .select("id")
    .maybeSingle();
  return !!claimed;
}

/** Unlocks the schedule and records the run, so its cadence advances. */
export async function finishSchedule(
  admin: DbClient,
  scheduleId: string,
): Promise<void> {
  await admin
    .from("report_schedules")
    .update({ last_run_at: new Date().toISOString(), locked_at: null })
    .eq("id", scheduleId);
}
