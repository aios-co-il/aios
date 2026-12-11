import { BATCH_SIZE, type CronState } from "../context.ts";

/**
 * Starts the next batch in its own call without waiting for it, so one run
 * stays inside the edge time limit however many tables are pending.
 */
export function triggerNextBatch(
  state: CronState,
  batchOffset: number,
  forceAll: boolean,
): void {
  fetch(`${state.supabaseUrl}/functions/v1/cron-sync-ahrefs`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${state.serviceKey}`,
    },
    body: JSON.stringify({
      batch_offset: batchOffset + BATCH_SIZE,
      force: forceAll,
    }),
  }).catch((e) =>
    console.error("[cron-ahrefs] next batch trigger failed:", e?.message),
  );
}
