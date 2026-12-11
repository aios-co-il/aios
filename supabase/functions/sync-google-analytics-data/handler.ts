import { isRecord } from "../_shared/ads-sync/is-record.ts";
import { serviceClient } from "../_shared/supabase-clients.ts";
import { resolvePropertyAccess } from "./access/resolve-access.ts";
import { openStoredConnection } from "./access/stored-connection.ts";
import { ensureFreshToken } from "./access/fresh-token.ts";
import { analyticsRecords } from "./records/analytics-records.ts";
import { ensureFields } from "./records/fields.ts";
import { insertRecords, markSynced } from "./records/write.ts";
import { fetchCoreReports } from "./reports/core-reports.ts";
import { reportDateRange } from "./reports/date-range.ts";
import { fetchEventReports } from "./reports/event-reports.ts";
import { fetchMonthlyOrganic } from "./reports/monthly-organic.ts";
import { loadTable } from "./table.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

/**
 * Replaces a GA table's records with fresh Data API reports: traffic, daily,
 * pages, channel groups, events and 24 months of organic traffic.
 */
export async function handleRequest(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { tableId, startDate, endDate } = await req.json();
    const supabase = serviceClient();

    const table = await loadTable(supabase, tableId);
    const connection = await openStoredConnection(supabase, table);
    await ensureFreshToken(supabase, connection, false);
    const accessToken = await resolvePropertyAccess(
      supabase,
      table,
      connection,
    );

    const range = reportDateRange(startDate, endDate);
    const core = await fetchCoreReports(table.propertyId, accessToken, range);
    // Old records go before the event reports are fetched, as they always have.
    await supabase.from("crm_records").delete().eq("table_id", tableId);
    await ensureFields(supabase, tableId);
    const events = await fetchEventReports(
      table.propertyId,
      accessToken,
      range,
    );
    const monthlyOrganic = await fetchMonthlyOrganic(
      table.propertyId,
      accessToken,
    );

    const records = analyticsRecords(table, {
      ...core,
      ...events,
      monthlyOrganic,
    });
    await insertRecords(supabase, records);
    await markSynced(supabase, table);

    return new Response(
      JSON.stringify({ success: true, records_synced: records.length }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (error: unknown) {
    console.error("Sync error:", error);
    return new Response(JSON.stringify({ error: errorMessage(error) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
}

/** The text the caller sees for a failed sync. */
function errorMessage(error: unknown): string {
  if (isRecord(error) && typeof error.message === "string" && error.message) {
    return error.message;
  }
  return String(error);
}
