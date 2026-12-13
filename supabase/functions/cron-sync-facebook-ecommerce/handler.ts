import { cronCallerAllowed } from "./caller.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { kickNextBatch } from "../_shared/kick-next-batch.ts";
import { startBatchBudget } from "../_shared/ads-sync/batch-budget.ts";
import { jerusalemToday } from "../_shared/report-sync-window.ts";
import { postSyncFor } from "./post-sync.ts";
import {
  type EcommerceTable,
  syncTable,
  type TableResult,
} from "./table-sync.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

/**
 * Syncs the active Meta ecommerce report tables from `batch_offset` while the
 * time budget lasts, then queues the next batch or, after the last one,
 * refreshes the campaign pulse snapshot.
 */
export async function handleEcommerceCron(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  if (!cronCallerAllowed(req)) {
    console.warn(
      "[cron-sync-facebook-ecommerce] refused: caller is not the service role",
    );
    return new Response(JSON.stringify({ error: "unauthorized" }), {
      status: 401,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    );

    let body: { batch_offset?: unknown } = {};
    try {
      body = await req.json();
    } catch {
      /* cron posts an empty body */
    }
    const batchOffset = Number(body.batch_offset) || 0;
    const budget = startBatchBudget(batchOffset);

    // Skip explicitly paused campaigns (campaign_active = false) — those are
    // excluded from pulse/health too, so there is no point refreshing them.
    const { data: allTables, error } = await supabaseAdmin
      .from("crm_tables")
      .select("id, name, tenant_id, campaign_active, integration_settings")
      .eq("integration_type", "facebook_ecommerce")
      .not("campaign_active", "is", false)
      .order("id");

    if (error) {
      throw error;
    }

    console.log(
      `[cron-sync-facebook-ecommerce] batch offset=${batchOffset} of ${allTables?.length || 0}`,
    );

    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const results: Array<TableResult> = [];
    const today = jerusalemToday();
    const postSync = postSyncFor(supabaseUrl, serviceKey);

    for (const table of ((allTables || []) as Array<EcommerceTable>).slice(
      batchOffset,
    )) {
      if (!budget.take()) {
        break;
      }
      await syncTable(table, today, postSync, results);
    }

    const nextOffset = budget.nextOffset(allTables?.length || 0);
    if (nextOffset !== null) {
      await kickNextBatch(supabaseAdmin, "cron-sync-facebook-ecommerce", {
        batch_offset: nextOffset,
      });
    } else {
      // Pulse reads these rows. Refresh the snapshot after the chain finishes;
      // do not send WhatsApp from the sync.
      const pulseResponse = await fetch(
        `${supabaseUrl}/functions/v1/campaign-pulse-snapshot`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${serviceKey}`,
          },
          body: JSON.stringify({
            deliver: false,
            source: "post_facebook_ecommerce_sync",
          }),
        },
      );
      if (!pulseResponse.ok) {
        console.error(
          "[cron-sync-facebook-ecommerce] pulse calculation failed:",
          await pulseResponse.text(),
        );
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        total: allTables?.length || 0,
        batch_offset: batchOffset,
        results,
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  } catch (error: unknown) {
    console.error("Error in cron-sync-facebook-ecommerce:", error);
    return new Response(
      JSON.stringify({ error: (error as { message: string }).message }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }
}
