import { syncAdsWindow } from "../_shared/ads-sync/write-window.ts";
import {
  buildAllLevelInsightRecords,
  type CampaignStatus,
  type InsightRecord,
} from "../_shared/fbInsights.ts";
import {
  jerusalemToday,
  planScheduledSyncWindows,
  type SyncWindow,
} from "../_shared/report-sync-window.ts";
import { runCatchup, runHistoryBackfill } from "./catchup.ts";
import {
  type InsightsDb,
  type InsightsSettings,
  type InsightsTable,
  SOURCE,
  stringSetting,
} from "./context.ts";
import type { ResultMaps } from "./meta/result-maps.ts";

/** The account this table syncs and what its campaigns count. */
export type AccountSync = {
  adAccountId: string;
  accessToken: string;
  campaignStatuses: Record<string, CampaignStatus>;
  resultMaps: ResultMaps;
};

/**
 * Writes the catch-up, the pinned history backfill and the refresh window
 * (scheduled plan), and returns the refresh's rows and outcome with the
 * markers to save.
 */
export async function syncScheduledWindows(
  supabase: InsightsDb,
  table: InsightsTable,
  settings: InsightsSettings,
  account: AccountSync,
) {
  const today = jerusalemToday();
  const storedHistoryFrom = stringSetting(settings, "scheduled_history_from");
  const plan = planScheduledSyncWindows(
    today,
    storedHistoryFrom,
    stringSetting(settings, "scheduled_synced_through"),
    stringSetting(settings, "scheduled_lookback_on"),
  );
  // Replace the window only when the fetch allows it (syncAdsWindow): an empty
  // run or a failed campaign-level fetch keeps the stored rows.
  /** Writes one window of this table. */
  function writeWindow(syncWindow: SyncWindow) {
    return writeInsightsWindow(supabase, table, account, syncWindow);
  }

  let historyFrom = plan.historyFrom;
  const catchupError = plan.catchup
    ? await runCatchup(writeWindow, plan.catchup)
    : null;
  if (catchupError) {
    historyFrom = storedHistoryFrom ?? plan.refresh.startDate;
    console.error(`[${SOURCE}] ${table.name}: catch-up failed:`, catchupError);
  }
  // A one-off past window pinned by a migration; it writes rows only, so
  // the alerts still read the refresh alone.
  const backfilled = await runHistoryBackfill(writeWindow, settings, {
    catchup: plan.catchup,
    today,
  });
  if (backfilled && backfilled.status !== "ok") {
    console.error(
      `[${SOURCE}] ${table.name}: history backfill ${backfilled.status}, kept for the next run:`,
      backfilled.error,
    );
  }
  const { insights, outcome } = await writeWindow(plan.refresh);
  return { plan, historyFrom, backfilled, insights, outcome };
}

/** Fetches every level of one window and replaces its stored rows. */
async function writeInsightsWindow(
  supabase: InsightsDb,
  table: InsightsTable,
  account: AccountSync,
  syncWindow: SyncWindow,
) {
  const { resultMaps } = account;
  const {
    records: insights,
    levelCounts,
    levelErrors,
  } = await buildAllLevelInsightRecords(
    account.adAccountId,
    syncWindow.startDate,
    syncWindow.endDate,
    account.accessToken,
    account.campaignStatuses,
    resultMaps.resultLeadTypes,
    resultMaps.optimizationGoals,
    resultMaps.resultMetrics,
    resultMaps.destinationTypes,
  );
  console.log(
    `[${SOURCE}] ${table.name}: fetched ${insights.length} rows ${syncWindow.startDate}..${syncWindow.endDate}`,
    levelCounts,
  );
  const outcome = await syncAdsWindow(
    { deleteClient: supabase },
    {
      tableId: table.id,
      tenantId: table.tenant_id,
      window: syncWindow,
      records: insights,
      levelCounts,
      levelErrors,
      source: SOURCE,
    },
  );
  return { insights: insights as Array<InsightRecord>, outcome };
}
