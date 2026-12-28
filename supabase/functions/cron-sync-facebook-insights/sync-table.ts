import {
  failedRunRecorder,
  saveSyncRun,
} from "../_shared/ads-sync/save-run.ts";
import {
  isWriteSuccess,
  scheduledMarkerPatch,
} from "../_shared/ads-sync/outcome.ts";
import { fetchAccountStatus } from "../_shared/fb-insights/account-status.ts";
import { fetchCampaignStatuses } from "../_shared/fb-insights/campaigns.ts";
import { fetchLastMetaCampaignActivity } from "../_shared/fb-insights/lastActivity.ts";
import { latestCampaignUpdatedTime } from "../_shared/fbInsights.ts";
import { runTableAlerts } from "./alerts/run-alerts.ts";
import { insightsAccessToken } from "./connection.ts";
import {
  type BatchResults,
  errorMessage,
  type InsightsDb,
  type InsightsTable,
  SOURCE,
  stringSetting,
} from "./context.ts";
import { ensureInsightFields } from "./fields.ts";
import { adAccountIdOf } from "./meta/account.ts";
import { fetchResultMaps } from "./meta/result-maps.ts";
import { syncScheduledWindows } from "./windows.ts";

/**
 * Syncs one table and runs its alerts, counting it in `results`. A table
 * without an ad account or a Facebook token is skipped uncounted; a failure
 * before the run was saved is recorded as a failed run.
 */
export async function syncTable(
  supabase: InsightsDb,
  table: InsightsTable,
  results: BatchResults,
): Promise<void> {
  const run = { tableId: table.id, tenantId: table.tenant_id };
  // True once this table's run was recorded, so the catch does not overwrite it.
  let runRecorded = false;
  try {
    const settings = table.integration_settings || {};
    const adAccountId = adAccountIdOf(settings.ad_account_id);
    const previousAccountStatus = stringSetting(settings, "account_status");
    if (!adAccountId) {
      return;
    }
    const accessToken = await insightsAccessToken(supabase, table, settings);
    if (!accessToken) {
      return;
    }

    const campaignStatuses = await fetchCampaignStatuses(
      adAccountId,
      accessToken,
    );
    const resultMaps = await fetchResultMaps(
      adAccountId,
      accessToken,
      campaignStatuses,
    );
    const account = await fetchAccountStatus(adAccountId, accessToken);
    await ensureInsightFields(supabase, table.id);

    const synced = await syncScheduledWindows(supabase, table, settings, {
      adAccountId,
      accessToken,
      campaignStatuses,
      resultMaps,
    });
    const { outcome, plan } = synced;
    const lastMetaActivity = await fetchLastMetaCampaignActivity(
      accessToken,
      adAccountId,
    );

    // last_sync_at (column + settings) and the scheduled markers move only after
    // a successful write; the attempt and its outcome are always recorded.
    await saveSyncRun(supabase, run, {
      outcome,
      fallbackSettings: settings,
      settingsPatch: {
        ...scheduledMarkerPatch(outcome.status, {
          scheduled_history_from: synced.historyFrom,
          scheduled_synced_through: plan.syncedThrough,
          scheduled_lookback_on: plan.lookbackOn,
        }),
        ...synced.backfilled?.settingsPatch,
        ...(isWriteSuccess(outcome.status)
          ? { last_insights_until: plan.refresh.endDate }
          : {}),
        last_campaign_updated_at: latestCampaignUpdatedTime(campaignStatuses),
        last_meta_activity: lastMetaActivity,
        account_status: account.status,
        account_disable_reason: account.disableReason,
      },
    });
    runRecorded = true;

    if (outcome.status === "failed") {
      results.failed++;
      results.errors.push(`${table.name}: ${outcome.error}`);
    } else {
      results.synced++;
    }

    await runTableAlerts(supabase, table, {
      adAccountId,
      accessToken,
      account,
      previousAccountStatus,
      campaignStatuses,
      insights: synced.insights,
    });
  } catch (tableError: unknown) {
    const message = (tableError as { message?: string })?.message;
    console.error(`❌ Error syncing table ${table.name}:`, message);
    if (!runRecorded) {
      await failedRunRecorder(supabase, {
        ...run,
        source: SOURCE,
        fallbackSettings: table.integration_settings || {},
      })(errorMessage(tableError));
    }
    results.failed++;
    results.errors.push(`${table.name}: ${message}`);
  }
}
