import { redactSyncError } from "../_shared/ads-sync/redact.ts";
import { failedRunRecorder } from "../_shared/ads-sync/save-run.ts";
import { fetchReportRecords } from "./campaign/fetch-records.ts";
import { prepareConnection } from "./connection/prepare.ts";
import { enrichConversionCategories } from "./conversion-enrichment.ts";
import {
  corsHeaders,
  jsonResponse,
  requestClients,
  SOURCE,
} from "./context.ts";
import { runGaqlSearch } from "./gaql/search.ts";
import { runOperationalScan } from "./operational.ts";
import { readSyncRequest } from "./request/body.ts";
import { resolveCaller } from "./request/caller.ts";
import { loadSyncTarget } from "./request/table.ts";
import { verifySiteLeads } from "./verified/site-leads.ts";
import { syncWindowFor } from "./window.ts";
import { ensureReportFields } from "./write/fields.ts";
import { saveReportRows } from "./write/save.ts";

/** Syncs one Google Ads report table (or scans its campaigns' status with operational_only). */
export async function handleRequest(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  // Set once the table is known: a run that cannot fetch or write is recorded as
  // failed instead of leaving the previous outcome in place.
  let recordFailure: ((message: string) => Promise<void>) | null = null;
  try {
    const { supabase, supabaseAdmin } = requestClients(req);
    const caller = await resolveCaller(req, supabase);
    if (caller instanceof Response) {
      return caller;
    }
    const request = await readSyncRequest(req);
    const tableId = request.table_id;
    if (!tableId) {
      return jsonResponse({ error: "table_id required" }, 400);
    }
    // The cron reads with the service role: its anon-key client resolves as `anon`,
    // which RLS hides every row from. Real user calls keep RLS enforcement.
    const target = await loadSyncTarget(
      caller.trusted ? supabaseAdmin : supabase,
      tableId,
    );
    if (target instanceof Response) {
      return target;
    }
    const { table, settings } = target;
    const run = { tableId, tenantId: table.tenant_id };
    // Operational-only scans write no report rows, so they leave the outcome alone.
    if (!request.operational_only) {
      recordFailure = failedRunRecorder(supabaseAdmin, {
        ...run,
        source: SOURCE,
        catchup: request.update_last_sync === false,
        fallbackSettings: settings,
      });
    }

    const api = await prepareConnection(supabaseAdmin, target, recordFailure);
    if (api instanceof Response) {
      return api;
    }
    const resolved = syncWindowFor(
      tableId,
      settings.date_range || "last_30_days",
      request,
      caller.trusted,
    );
    if (resolved instanceof Response) {
      return resolved;
    }
    if (request.operational_only) {
      return await runOperationalScan(supabaseAdmin, api, target);
    }

    const window = resolved.window;
    const fetched = await fetchReportRecords(
      supabaseAdmin,
      api,
      target,
      window,
      recordFailure,
    );
    if (fetched instanceof Response) {
      return fetched;
    }
    await enrichConversionCategories(fetched.records, {
      runGaqlSearch: (query) => runGaqlSearch(api, query),
      startIso: window.startDate,
      endIso: window.endDate,
      campaignType: settings.campaign_type,
    });
    const verified = await verifySiteLeads(
      supabaseAdmin,
      table.client_id,
      fetched.records,
      window.startDate,
    );
    await ensureReportFields(supabaseAdmin, tableId);
    return await saveReportRows(supabaseAdmin, {
      run,
      caller,
      request,
      settings,
      window,
      stampsLastSync: resolved.stampsLastSync,
      fetched,
      verified,
    });
  } catch (error) {
    console.error("Error in sync-google-ads-data:", error);
    await recordFailure?.(
      error instanceof Error ? error.message : String(error),
    );
    // Upstream errors can print the request URL, access token included.
    const message = error instanceof Error ? error.message : undefined;
    return jsonResponse({ error: redactSyncError(message ?? error) }, 500);
  }
}
