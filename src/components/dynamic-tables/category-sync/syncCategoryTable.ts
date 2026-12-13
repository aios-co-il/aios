/* eslint-disable @typescript-eslint/no-explicit-any -- free-form edge function body */
import { supabase } from "@/integrations/supabase/client";
import { isSeoReportSource } from "@/lib/seoReports";
import {
  ADS_SYNC_FUNCTIONS,
  isAdsSyncTable,
  planSyncPieces,
  syncAdsTableRange,
} from "@/lib/adsRangeSync/syncAdsTableRange";
import { rangeSyncFailureMessage } from "@/lib/adsRangeSync/rangeSyncFailureMessage";
import { syncStoredAhrefsReportTable } from "./syncStoredAhrefsReport";
import type { CategoryTable } from "./types";

/** The sync edge function of each integration type the control syncs. */
export const FN_BY_TYPE: Record<string, string> = {
  ...ADS_SYNC_FUNCTIONS,
  google_analytics: "sync-google-analytics-data",
  google_search_console: "sync-google-search-console-data",
  ahrefs: "sync-ahrefs-data",
};

/** Whether the table is an Ahrefs table fed from stored SEO reports. */
export function isAhrefsReportTable(t: CategoryTable): boolean {
  return (
    t.integration_type === "ahrefs" &&
    isSeoReportSource(t.integration_settings?.data_source)
  );
}

/**
 * An ads report has no selected range here, so it syncs the legacy 120 days
 * in 30-day requests: one 120-day request outlasts the edge limit on a large
 * account.
 */
async function syncAdsTableInPieces(table: CategoryTable): Promise<void> {
  const result = await syncAdsTableRange(
    table,
    planSyncPieces({ filter: "all" }),
  );
  if (result.failure) {
    throw new Error(rangeSyncFailureMessage(result));
  }
}

/** Syncs one syncable table through its integration's path; throws on failure. */
export async function syncCategoryTable(t: CategoryTable): Promise<void> {
  if (isAhrefsReportTable(t)) {
    await syncStoredAhrefsReportTable(t);
    return;
  }
  if (isAdsSyncTable(t)) {
    await syncAdsTableInPieces(t);
    return;
  }
  // Build per-integration body. Ahrefs requires a config object with target+dataType.
  const body: Record<string, any> = { tableId: t.id, table_id: t.id };
  if (t.integration_type === "ahrefs") {
    const settings = t.integration_settings || {};
    body.config = {
      target: settings.targetDomain || settings.target || settings.domain,
      dataType: settings.reportType || settings.dataType || "site_explorer",
      country: settings.country,
      limit: settings.limit,
    };
  }
  const fnName = FN_BY_TYPE[t.integration_type as string];
  const { error } = await supabase.functions.invoke(fnName, { body });
  if (error) {
    throw error;
  }
}
