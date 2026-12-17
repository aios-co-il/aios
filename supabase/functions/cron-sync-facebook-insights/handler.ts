import { cronCallerAllowed } from "./caller.ts";
import { startBatchBudget } from "../_shared/ads-sync/batch-budget.ts";
import { finishBatch } from "./batch-end.ts";
import {
  type BatchResults,
  insightsDb,
  type InsightsTable,
} from "./context.ts";
import { syncTable } from "./sync-table.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

/**
 * Syncs the active Facebook Insights tables (or `table_ids`) from
 * `batch_offset` while the time budget lasts, then chains the next batch or,
 * after the last one, refreshes the campaign pulse.
 */
export async function handleRequest(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  if (!cronCallerAllowed(req)) {
    console.warn(
      "[cron-sync-facebook-insights] refused: caller is not the service role",
    );
    return new Response(JSON.stringify({ error: "unauthorized" }), {
      status: 401,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const supabase = insightsDb();
    const body = await readBody(req);
    const batchOffset: number = body.batch_offset || 0;
    const tableIds: Array<string> | null = body.table_ids || null;
    const budget = startBatchBudget(batchOffset);

    let query = supabase
      .from("crm_tables")
      .select("*")
      .eq("integration_type", "facebook_insights")
      // A switched-off report (an inactive client's) pulls no data.
      .not("campaign_active", "is", false)
      .order("id");
    if (tableIds && tableIds.length > 0) {
      query = query.in("id", tableIds);
    }
    const { data, error: tablesError } = await query;
    if (tablesError) {
      console.error("Error fetching tables:", tablesError);
      throw tablesError;
    }
    const allTables = (data || []) as Array<InsightsTable>;

    const results: BatchResults = {
      total: allTables.length,
      batch_offset: batchOffset,
      batch_size: 0,
      has_more: false,
      synced: 0,
      failed: 0,
      errors: [],
    };
    for (const table of allTables.slice(batchOffset)) {
      if (!budget.take()) {
        break;
      }
      await syncTable(supabase, table, results);
    }

    const nextOffset = budget.nextOffset(results.total);
    results.batch_size = budget.taken;
    results.has_more = nextOffset !== null;
    await finishBatch(supabase, nextOffset, tableIds);

    const allFailed = results.failed > 0 && results.synced === 0;
    if (allFailed) {
      console.error(
        `[cron-sync-facebook-insights] every attempted table failed (${results.failed}/${results.batch_size})`,
      );
    }

    return new Response(
      JSON.stringify({
        success: !allFailed,
        ...results,
        completed_at: new Date().toISOString(),
      }),
      {
        status: allFailed ? 500 : 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  } catch (error: unknown) {
    console.error("❌ Cron sync error:", error);
    return new Response(
      JSON.stringify({ error: (error as { message?: string })?.message }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }
}

/** The batch parameters; missing or invalid JSON means a full sync. */
async function readBody(
  req: Request,
): Promise<{ batch_offset?: number; table_ids?: Array<string> }> {
  try {
    return await req.json();
  } catch {
    return {};
  }
}
