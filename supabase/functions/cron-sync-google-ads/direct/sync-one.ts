import { planHistoryBackfill } from "../../_shared/ads-sync/history-backfill.ts";
import {
  jerusalemToday,
  planScheduledSyncWindows,
} from "../../_shared/report-sync-window.ts";
import type { AdsTable, CronContext } from "../context.ts";
import { postSync, type SyncAttempt } from "./post-sync.ts";

/** What syncing one table needs beyond the table. */
export type DirectRun = {
  ctx: CronContext;
  operationalOnly?: boolean;
  /**
   * Tables whose history backfill this invocation already posted: the
   * rate-limit retry re-runs a table with the settings read at the start,
   * so it would fetch the backfill window again.
   */
  backfillPosted: Set<string>;
};

/**
 * One table's scheduled sync: the pinned history backfill (a failure keeps
 * it for the next run), the catch-up slice, then the refresh window; or
 * only the operational data when asked.
 */
export async function syncOne(
  run: DirectRun,
  table: AdsTable,
): Promise<SyncAttempt> {
  const { ctx } = run;
  if (run.operationalOnly) {
    return postSync(ctx, { table_id: table.id, operational_only: true });
  }
  const settings = table.integration_settings || {};
  const today = jerusalemToday();
  const plan = planScheduledSyncWindows(
    today,
    settings.scheduled_history_from,
    settings.scheduled_synced_through,
    settings.scheduled_lookback_on,
  );
  const backfill = planHistoryBackfill(settings, {
    catchup: plan.catchup,
    today,
  });
  if (backfill && !run.backfillPosted.has(table.id)) {
    run.backfillPosted.add(table.id);
    // sync-google-ads-data clears the marker after its write.
    const filled = await postSync(ctx, {
      table_id: table.id,
      start_date: backfill.startDate,
      end_date: backfill.endDate,
      history_backfill: true,
      update_last_sync: false,
    });
    if (!filled.ok) {
      console.error(
        `[cron-google-ads] ${table.name}: history backfill failed, kept for the next run: ${filled.reason}`,
      );
    }
  }
  if (plan.catchup) {
    const chunk = await postSync(ctx, {
      table_id: table.id,
      start_date: plan.catchup.startDate,
      end_date: plan.catchup.endDate,
      scheduled_history_from: plan.historyFrom,
      update_last_sync: false,
    });
    if (!chunk.ok) {
      return chunk;
    }
  }
  return postSync(ctx, {
    table_id: table.id,
    start_date: plan.refresh.startDate,
    end_date: plan.refresh.endDate,
    scheduled_synced_through: plan.syncedThrough,
    scheduled_lookback_on: plan.lookbackOn,
    ...(plan.catchup ? {} : { scheduled_history_from: plan.historyFrom }),
  });
}
