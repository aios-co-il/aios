import type { TableSyncResult } from "./indexTypes.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { kickNextBatch } from "../_shared/kick-next-batch.ts";
import { asRecord, errorMessage } from "../_shared/provider-json.ts";
import {
  countCronTables,
  cronRunResponse,
} from "../_shared/sync-cron/run-body.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(supabaseUrl, serviceKey);

  const startedAt = new Date().toISOString();
  const results: Array<TableSyncResult> = [];

  // Process tables in batches and self-invoke the next batch, so a large number
  // of GA tables completes across chained invocations instead of timing out in
  // one (which previously left most tables un-synced).
  const BATCH_SIZE = 6;
  let batchOffset = 0;
  try {
    const b = await req.json();
    batchOffset = Number(b?.batch_offset) || 0;
  } catch {
    /* no body */
  }

  try {
    // Find all crm_tables that are linked to a google_analytics integration.
    // We sync per-table because sync-google-analytics-data expects { tableId }.
    const { data: allTables, error: tablesError } = await supabase
      .from("crm_tables")
      .select("id, tenant_id, name, integration_settings, integration_type")
      .eq("integration_type", "google_analytics")
      // A switched-off report (an inactive client's) pulls no data.
      .not("campaign_active", "is", false)
      .order("id");

    if (tablesError) {
      throw tablesError;
    }

    const tables = (allTables || []).slice(
      batchOffset,
      batchOffset + BATCH_SIZE,
    );
    const hasMore = (allTables || []).length > batchOffset + BATCH_SIZE;
    console.log(
      `[cron-ga] batch offset=${batchOffset} size=${tables.length} of ${(allTables || []).length} (hasMore=${hasMore})`,
    );

    // Queue the next batch before this one does its work. pg_net keeps the
    // request alive after this invocation returns.
    if (hasMore) {
      await kickNextBatch(supabase, "cron-sync-google-analytics", {
        batch_offset: batchOffset + BATCH_SIZE,
      });
    }

    // Compute 90-day window (per project rule).
    const endDate = new Date().toISOString().split("T")[0];
    const start = new Date();
    start.setDate(start.getDate() - 90);
    const startDate = start.toISOString().split("T")[0];

    for (const t of tables || []) {
      const settings = asRecord(t.integration_settings);
      const integrationId = settings.integrationId || settings.integration_id;
      const propertyId = settings.propertyId || settings.property_id;
      if (!integrationId || !propertyId) {
        results.push({
          tableId: t.id,
          status: "skipped",
          reason: "missing integration/property",
        });
        continue;
      }

      // Skip if the linked integration is flagged needs_reauth.
      const { data: integ } = await supabase
        .from("tenant_integrations")
        .select("id, settings, is_active")
        .eq("id", integrationId)
        .maybeSingle();

      // A table whose connection is lost did not sync: it counts as failed.
      if (!integ || integ.is_active === false) {
        results.push({
          tableId: t.id,
          status: "failed",
          reason: "integration inactive or missing",
        });
        continue;
      }
      if (asRecord(integ.settings).needs_reauth) {
        results.push({
          tableId: t.id,
          status: "failed",
          reason: "needs_reauth",
        });
        continue;
      }

      try {
        const resp = await fetch(
          `${supabaseUrl}/functions/v1/sync-google-analytics-data`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${serviceKey}`,
            },
            body: JSON.stringify({ tableId: t.id, startDate, endDate }),
          },
        );

        const ok = resp.ok;
        const text = await resp.text();
        results.push({
          tableId: t.id,
          tenantId: t.tenant_id,
          name: t.name,
          status: ok ? "success" : "failed",
          httpStatus: resp.status,
          response: ok ? undefined : text.slice(0, 500),
        });

        // Record health.
        try {
          await supabase.rpc("record_integration_result", {
            p_tenant_id: t.tenant_id,
            p_provider: "google_analytics",
            p_success: ok,
          });
        } catch (_e) {
          /* non-fatal */
        }
      } catch (err) {
        results.push({
          tableId: t.id,
          status: "error",
          error: String(errorMessage(err) || err),
        });
        try {
          await supabase.rpc("record_integration_result", {
            p_tenant_id: t.tenant_id,
            p_provider: "google_analytics",
            p_success: false,
          });
        } catch (_e) {
          /* non-fatal */
        }
      }
    }

    // Never a plain success when every table of this batch failed (AIO-342).
    const counts = countCronTables(results, {
      synced: ["success"],
      failed: ["failed", "error"],
    });
    console.log("[cron-ga] Done:", JSON.stringify(counts));
    return cronRunResponse(
      "cron-ga",
      counts,
      { startedAt, batch_offset: batchOffset, total: results.length, results },
      corsHeaders,
    );
  } catch (error) {
    console.error("[cron-ga] Fatal error:", error);
    return new Response(
      JSON.stringify({ error: String(errorMessage(error) || error), results }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }
});
