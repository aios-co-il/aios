import type { AdsEntityLevel } from "../../_shared/ads-sync/levels.ts";
import { scheduledMarkerPatch } from "../../_shared/ads-sync/outcome.ts";
import { requestedHistoryBackfillPatch } from "../../_shared/ads-sync/history-backfill.ts";
import { syncRunBody } from "../../_shared/ads-sync/run-response.ts";
import { saveSyncRun } from "../../_shared/ads-sync/save-run.ts";
import { syncAdsWindow } from "../../_shared/ads-sync/write-window.ts";
import { jsonResponse, SOURCE, type SyncDb } from "../context.ts";
import type { FetchedRecords } from "../campaign/fetch-records.ts";
import type { Caller } from "../request/caller.ts";
import type { SyncRequest } from "../request/body.ts";
import type { TableSettings } from "../request/table.ts";
import { carryStoredVerifiedLeads } from "../stored-verified-leads.ts";
import type { VerifiedLeads } from "../verified/site-leads.ts";

/** Everything the write step needs about this run. */
export type RunToSave = {
  run: { tableId: string; tenantId: string };
  caller: Caller;
  request: SyncRequest;
  settings: TableSettings;
  window: { startDate: string; endDate: string };
  stampsLastSync: boolean;
  fetched: FetchedRecords;
  verified: VerifiedLeads;
};

/** Replaces the window's rows, stamps the run, and answers with its outcome. */
export async function saveReportRows(
  admin: SyncDb,
  toSave: RunToSave,
): Promise<Response> {
  const { run, caller, request, settings, fetched, verified } = toSave;
  const { records, levelErrors } = fetched;
  /** The number of records at one entity level. */
  function byLevelCount(level: AdsEntityLevel): number {
    return records.filter((r) => (r.entity_level || "campaign") === level)
      .length;
  }
  const byLevel = {
    campaign: byLevelCount("campaign"),
    adset: byLevelCount("adset"),
    ad: byLevelCount("ad"),
  };

  if (verified.verifiedFrom) {
    await carryStoredVerifiedLeads(admin, {
      tableId: run.tableId,
      tenantId: run.tenantId,
      records,
      coveredFrom: verified.verifiedFrom,
    });
  }

  // Admin client bypasses RLS; what may be replaced (table_id-only): see syncAdsWindow.
  const outcome = await syncAdsWindow(
    { deleteClient: admin },
    {
      tableId: run.tableId,
      tenantId: run.tenantId,
      createdBy: caller.userId,
      window: toSave.window,
      records,
      levelCounts: byLevel,
      levelErrors,
      source: SOURCE,
    },
  );
  console.log(
    `[sync-google-ads] outcome: ${outcome.status}, inserted: ${outcome.rows}`,
    outcome.error || "",
  );

  // last_sync_at (column + settings) and the scheduled markers move only after a
  // successful write; catch-up chunks (update_last_sync=false) never stamp it.
  const { lastSyncAt } = await saveSyncRun(admin, run, {
    outcome,
    catchup: request.update_last_sync === false || !toSave.stampsLastSync,
    fallbackSettings: settings,
    settingsPatch: {
      ...scheduledMarkerPatch(outcome.status, {
        scheduled_history_from: request.scheduled_history_from,
        scheduled_synced_through: request.scheduled_synced_through,
        scheduled_lookback_on: request.scheduled_lookback_on,
      }),
      // Only the scheduled cron may clear the history backfill marker.
      ...requestedHistoryBackfillPatch(outcome.status, {
        historyBackfill: request.history_backfill,
        trusted: caller.trusted,
      }),
    },
  });
  console.log(`[sync-google-ads] by_level`, byLevel);

  const { body, status } = syncRunBody(outcome, lastSyncAt, {
    by_level: byLevel,
    verified_against: verified.verifiedSiteUrl,
  });
  return jsonResponse(body, status);
}
