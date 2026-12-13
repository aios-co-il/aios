import { scheduledMarkerPatch } from "../../_shared/ads-sync/outcome.ts";
import { syncRunBody } from "../../_shared/ads-sync/run-response.ts";
import {
  failedRunRecorder,
  saveSyncRun,
} from "../../_shared/ads-sync/save-run.ts";
import { syncAdsWindow } from "../../_shared/ads-sync/write-window.ts";
import { resolveFacebookToken } from "../../_shared/fb-insights/table-token.ts";
import { latestCampaignUpdatedTime } from "../../_shared/fbInsights.ts";
import { fetchCampaignStatuses } from "../meta/campaigns.ts";
import { fetchInsightRecords } from "../meta/insights.ts";
import { callerOf, requestClients } from "../request/caller.ts";
import { json } from "../responses.ts";
import { loadEcommerceTable } from "../table/load.ts";
import { requestedWindow } from "../window/requested.ts";
import { ensureInsightFields } from "./fields.ts";

const SOURCE = "sync-facebook-ecommerce";

/** Set once the table is known, so an unexpected error is recorded as a failed run. */
export type FailureRecorder = {
  record: ((message: string) => Promise<void>) | null;
};

/** Checks the caller and table, pulls the window from Meta and writes it. */
export async function syncEcommerceTable(
  req: Request,
  failure: FailureRecorder,
): Promise<Response> {
  const { supabase, supabaseAdmin } = requestClients(req);
  const requestBody = await req.json();
  const { table_id, update_last_sync = true } = requestBody;
  const caller = await callerOf(req, requestBody, supabase);
  if (!caller) {
    return json({ error: "Unauthorized" }, 401);
  }
  if (!table_id) {
    return json({ error: "table_id required" }, 400);
  }

  // Use admin client for reads to support both user and cron contexts
  const readClient = caller.internalCron ? supabaseAdmin : supabase;
  const loaded = await loadEcommerceTable(readClient, table_id);
  if ("response" in loaded) {
    return loaded.response;
  }
  const { table, settings, adAccountId } = loaded;
  const tableTenantId = table.tenant_id;
  const accessToken = await resolveFacebookToken(
    supabaseAdmin,
    tableTenantId,
    settings,
    SOURCE,
  );
  if (!accessToken) {
    return json({ error: "Facebook not configured" }, 400);
  }

  const run = { tableId: table_id, tenantId: tableTenantId };
  failure.record = failedRunRecorder(supabaseAdmin, {
    ...run,
    source: SOURCE,
    catchup: update_last_sync === false,
    fallbackSettings: settings,
  });
  const resolvedWindow = requestedWindow(requestBody, loaded.dateRange, caller);
  if (!resolvedWindow.ok) {
    console.warn(
      `[sync-facebook-ecommerce] rejected window for ${table_id}: ${resolvedWindow.error}`,
    );
    return json({ error: resolvedWindow.error }, 400);
  }
  const syncWindow = resolvedWindow.window;

  const campaignStatuses = await fetchCampaignStatuses(
    adAccountId,
    accessToken,
  );
  const { records, levelCounts, levelErrors } = await fetchInsightRecords(
    adAccountId,
    { sinceStr: syncWindow.startDate, untilStr: syncWindow.endDate },
    accessToken,
    campaignStatuses,
  );
  await ensureInsightFields(supabaseAdmin, table_id);
  // Admin client bypasses RLS; what may be replaced (table_id-only): see syncAdsWindow.
  const outcome = await syncAdsWindow(
    { deleteClient: supabaseAdmin },
    {
      tableId: table_id,
      tenantId: tableTenantId,
      createdBy: caller.userId,
      window: syncWindow,
      records,
      levelCounts,
      levelErrors,
      source: SOURCE,
    },
  );
  console.log(
    `[sync-facebook-ecommerce] outcome: ${outcome.status}, inserted: ${outcome.rows}`,
    outcome.error || "",
  );

  // last_sync_at (column + settings) and the scheduled markers move only after a
  // successful write; catch-up chunks (update_last_sync=false) never stamp it.
  const { lastSyncAt } = await saveSyncRun(supabaseAdmin, run, {
    outcome,
    catchup: update_last_sync === false || !resolvedWindow.stampsLastSync,
    fallbackSettings: settings,
    settingsPatch: {
      last_campaign_updated_at: latestCampaignUpdatedTime(campaignStatuses),
      ...scheduledMarkerPatch(outcome.status, {
        scheduled_history_from: requestBody.scheduled_history_from,
        scheduled_synced_through: requestBody.scheduled_synced_through,
        scheduled_lookback_on: requestBody.scheduled_lookback_on,
      }),
    },
  });
  const { body, status } = syncRunBody(outcome, lastSyncAt);
  return json(body, status);
}
