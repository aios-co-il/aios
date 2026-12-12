import { planScheduledSyncWindows } from "../_shared/report-sync-window.ts";
import type { PostSync } from "./post-sync.ts";

/** An ecommerce report table, as the cron reads it. */
export type EcommerceTable = {
  id: string;
  name: string;
  integration_settings: unknown;
};

/** One table's line in the cron's answer. */
export type TableResult = Record<string, unknown>;

/**
 * Syncs one table: the history catch-up chunk when one is due, then the
 * refresh window, and adds its result line. A failed catch-up skips the
 * refresh; an error is caught and reported as that table's line.
 */
export async function syncTable(
  table: EcommerceTable,
  today: string,
  postSync: PostSync,
  results: Array<TableResult>,
): Promise<void> {
  try {
    const settings = (table.integration_settings || {}) as {
      scheduled_history_from?: string;
      scheduled_synced_through?: string;
      scheduled_lookback_on?: string;
    };
    const plan = planScheduledSyncWindows(
      today,
      settings.scheduled_history_from,
      settings.scheduled_synced_through,
      settings.scheduled_lookback_on,
    );
    if (plan.catchup) {
      const chunk = await postSync({
        table_id: table.id,
        start_date: plan.catchup.startDate,
        end_date: plan.catchup.endDate,
        scheduled_history_from: plan.historyFrom,
        update_last_sync: false,
      });
      if (!chunk.ok) {
        results.push({
          table_id: table.id,
          name: table.name,
          ok: false,
          stage: "catchup",
          ...chunk.body,
        });
        return;
      }
    }
    const refreshed = await postSync({
      table_id: table.id,
      start_date: plan.refresh.startDate,
      end_date: plan.refresh.endDate,
      scheduled_synced_through: plan.syncedThrough,
      scheduled_lookback_on: plan.lookbackOn,
      ...(plan.catchup ? {} : { scheduled_history_from: plan.historyFrom }),
    });
    console.log(
      `[cron] ${table.name} (${table.id}): ${refreshed.status}`,
      refreshed.body?.records_synced ?? refreshed.body?.error,
    );
    results.push({
      table_id: table.id,
      name: table.name,
      ok: refreshed.ok,
      ...refreshed.body,
    });
  } catch (e: unknown) {
    const message = (e as { message: string }).message;
    console.error(`[cron] failed for ${table.id}:`, message);
    results.push({
      table_id: table.id,
      name: table.name,
      ok: false,
      error: message,
    });
  }
}
