import { publicFunctionUrl } from "../_shared/public-api/url.ts";
import { chainNextBatch, refreshPulse } from "./batch-end.ts";
import {
  type AdsTable,
  type CronContext,
  cronContext,
  errorMessage,
  type TableResult,
} from "./context.ts";
import { runDirectBatch } from "./direct/run-batch.ts";
import { runMakeTables, tenantMakeAccount } from "./make/tenant-make.ts";
import { type CronRequest, readCronRequest } from "./request.ts";
import { corsHeaders, jsonResponse, runResponse } from "./response.ts";
import { alertMassSyncFailure } from "./mass-failure.ts";
import { alertStoppedCampaigns } from "./zero-spend.ts";

/**
 * The edge gateway rate-limits ~28 sync-google-ads-data calls per short
 * window, so each invocation syncs a small batch of direct-API tables and
 * chains the next (as cron-sync-facebook-insights does).
 */
const BATCH_SIZE = 3;

/**
 * Syncs this invocation's batch of direct-API Google Ads tables, chains the
 * next one, and on the first invocation runs the legacy Make scenarios and
 * the zero-spend check; the last scheduled batch refreshes the pulse.
 */
export async function handleRequest(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  const ctx = cronContext();
  try {
    const request = await readCronRequest(req);
    const tables = await loadTables(ctx, request.table_ids);
    if (tables.length === 0) {
      return jsonResponse({ message: "No Google Ads tables found" });
    }

    const results: Array<TableResult> = [];
    const webhookUrl = publicFunctionUrl("webhook-google-ads-sync");
    const { offset } = request;
    const allDirect = tables.filter((t) => {
      const ds = t.integration_settings?.data_source;
      return !ds || ds === "direct_api";
    });
    const directBatch = allDirect.slice(offset, offset + BATCH_SIZE);
    const hasMore = allDirect.length > offset + BATCH_SIZE;
    console.log(
      `[cron-google-ads] direct batch offset=${offset} size=${directBatch.length} of ${allDirect.length} (hasMore=${hasMore})`,
    );
    await runDirectBatch(
      {
        ctx,
        operationalOnly: request.operational_only,
        backfillPosted: new Set(),
      },
      directBatch,
      results,
    );
    if (hasMore) {
      await chainNextBatch(ctx, request, offset + BATCH_SIZE);
    }
    const isLastScheduled =
      !hasMore && !request.table_ids && !request.isBackfill;

    // The Make path and the zero-spend check are per tenant and independent
    // of the direct sync: only the first invocation runs them.
    if (offset !== 0 || request.operational_only) {
      if (isLastScheduled && request.operational_only) {
        return runResponse(results, {
          operational_only: true,
          batch_offset: offset,
        });
      }
      if (isLastScheduled) {
        await alertMassSyncFailure(ctx);
        await refreshPulse(ctx);
      }
      return runResponse(results, { batch_offset: offset });
    }

    await runTenants(ctx, tables, request, webhookUrl, results);
    if (isLastScheduled) {
      await alertMassSyncFailure(ctx);
      await refreshPulse(ctx);
    }
    return runResponse(results);
  } catch (error) {
    console.error("Cron sync error:", error);
    return jsonResponse({ error: errorMessage(error) }, 500);
  }
}

/** The active Google Ads tables (or `tableIds`), in a stable order. */
async function loadTables(
  ctx: CronContext,
  tableIds: Array<string> | undefined,
): Promise<Array<AdsTable>> {
  let query = ctx.supabase
    .from("crm_tables")
    .select("*")
    .eq("integration_type", "google_ads")
    // A switched-off report (an inactive client's) pulls no data.
    .not("campaign_active", "is", false)
    .order("id");
  if (tableIds && tableIds.length > 0) {
    query = query.in("id", tableIds);
  }
  const { data: tables, error: tablesError } = await query;
  if (tablesError) {
    throw new Error(`Failed to fetch tables: ${tablesError.message}`);
  }
  return (tables || []) as Array<AdsTable>;
}

/**
 * Per tenant with Make tables and a usable Make account: run its scenarios,
 * then check its tables for campaigns that stopped spending.
 */
async function runTenants(
  ctx: CronContext,
  tables: Array<AdsTable>,
  request: CronRequest,
  webhookUrl: string,
  results: Array<TableResult>,
): Promise<void> {
  const byTenant = Map.groupBy(tables, (t) => t.tenant_id);
  for (const [tenantId, tenantTables] of byTenant) {
    const makeTables = tenantTables.filter((t) => {
      const ds = t.integration_settings?.data_source;
      return ds === "make_api" || ds === "webhook";
    });
    if (makeTables.length === 0) {
      continue;
    }
    const account = await tenantMakeAccount(ctx, tenantId, makeTables, results);
    if (!account) {
      continue;
    }
    await runMakeTables(
      account,
      tenantId,
      makeTables,
      request,
      webhookUrl,
      results,
    );
    await alertStoppedCampaigns(ctx, tenantId, tenantTables);
  }
}
