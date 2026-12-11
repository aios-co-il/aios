import { kickNextBatch } from "../_shared/kick-next-batch.ts";
import { type CronContext, pause } from "./context.ts";
import type { CronRequest } from "./request.ts";

const NEXT_BATCH_GAP_MS = 6000;

/**
 * Chains the next batch after this one, with a gap, so the request rate
 * stays under the edge gateway's limit.
 */
export async function chainNextBatch(
  ctx: CronContext,
  request: CronRequest,
  nextOffset: number,
): Promise<void> {
  await pause(NEXT_BATCH_GAP_MS);
  await kickNextBatch(ctx.supabase, "cron-sync-google-ads", {
    batch_offset: nextOffset,
    ...(request.operational_only ? { operational_only: true } : {}),
    ...(request.isBackfill
      ? {
          backfill_from: request.backfill_from,
          backfill_to: request.backfill_to,
        }
      : {}),
    ...(request.table_ids ? { table_ids: request.table_ids } : {}),
  });
}

/** Recalculates the pulse snapshots from the stored rows (no delivery). */
export async function refreshPulse(ctx: CronContext): Promise<void> {
  const pulseResponse = await fetch(
    `${ctx.supabaseUrl}/functions/v1/campaign-pulse-snapshot`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${ctx.serviceKey}`,
      },
      body: JSON.stringify({ deliver: false, source: "google_ads_sync" }),
    },
  );
  if (!pulseResponse.ok) {
    console.error(
      "[cron-google-ads] pulse calculation failed:",
      await pulseResponse.text(),
    );
  }
}
