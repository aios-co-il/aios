import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

import {
  BATCH_SIZE,
  corsHeaders,
  type CronState,
  jsonResponse,
} from "./context.ts";
import { dryRunResponse } from "./dry-run.ts";
import { readCronRequest } from "./request.ts";
import { triggerNextBatch } from "./sync/next-batch.ts";
import { syncTable, type TableResult } from "./sync/sync-table.ts";
import { loadClients, loadLatestReports } from "./tables/client-data.ts";
import {
  clientIdFromTable,
  loadSeoTables,
  pendingTables,
} from "./tables/seo-tables.ts";

/**
 * Monthly Ahrefs sync of every SEO report table, BATCH_SIZE tables per call;
 * each call starts the next. `dry_run` shows the batch, `force` ignores the
 * month check.
 */
export async function handleRequest(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const supabase = createClient(supabaseUrl, serviceKey);
  const startedAt = new Date().toISOString();
  const results: Array<TableResult> = [];
  const { batchOffset, dryRun, forceAll } = await readCronRequest(req);

  try {
    const seoTables = await loadSeoTables(supabase);
    const clientIds = Array.from(
      new Set(
        seoTables
          .map((t) => clientIdFromTable(t))
          .filter(Boolean) as Array<string>,
      ),
    );
    const state: CronState = {
      supabase,
      supabaseUrl,
      serviceKey,
      latestReportByClient: await loadLatestReports(supabase, clientIds),
      clientRows: await loadClients(supabase, clientIds),
    };

    const pending = pendingTables(
      seoTables,
      state.latestReportByClient,
      forceAll,
    );
    const tables = pending.slice(batchOffset, batchOffset + BATCH_SIZE);
    const hasMore = pending.length > batchOffset + BATCH_SIZE;
    console.log(
      `[cron-ahrefs] offset=${batchOffset} batch=${tables.length} pending=${pending.length} seo=${seoTables.length} dryRun=${dryRun} hasMore=${hasMore}`,
    );

    if (dryRun) {
      const totals = {
        totalSeoTables: seoTables.length,
        pendingThisMonth: pending.length,
        batchOffset,
        hasMore,
      };
      return dryRunResponse(state, tables, totals, startedAt);
    }

    if (hasMore) {
      triggerNextBatch(state, batchOffset, forceAll);
    }
    for (const t of tables) {
      results.push(await syncTable(state, t));
    }

    return jsonResponse({
      startedAt,
      finishedAt: new Date().toISOString(),
      batch_offset: batchOffset,
      total_seo_tables: seoTables.length,
      pending_this_month: pending.length,
      batch_size: tables.length,
      hasMore,
      ...countByStatus(results),
      results,
    });
  } catch (error: unknown) {
    console.error("[cron-ahrefs] Fatal error:", error);
    return jsonResponse(
      {
        error: error instanceof Error ? error.message : String(error),
        results,
      },
      500,
    );
  }
}

/** How many tables succeeded, failed and were skipped. */
function countByStatus(results: Array<TableResult>) {
  const counts = { success: 0, failed: 0, skipped: 0 };
  for (const r of results) {
    counts[r.status] += 1;
  }
  return counts;
}
