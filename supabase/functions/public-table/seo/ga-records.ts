import type { ShareDb } from "../http.ts";
import type { StoredRow } from "../share.ts";

/** Only the GA row types used by computeGaOrganicByMonth — not thousands of daily rows. */
export async function fetchGaRecordsForSeoChart(
  supabase: ShareDb,
  gaTableId: string,
): Promise<Array<StoredRow>> {
  const reportTypes = [
    "monthly_channel",
    "daily_source",
    "monthly_organic",
  ] as const;
  const pages = await Promise.all(
    reportTypes.map((reportType) =>
      supabase
        .from("crm_records")
        .select("id, data")
        .eq("table_id", gaTableId)
        .eq("data->>report_type", reportType)
        .order("created_at", { ascending: false })
        .limit(reportType === "daily_source" ? 800 : 120),
    ),
  );
  const out: Array<StoredRow> = [];
  for (const { data, error } of pages) {
    if (error) {
      console.error("Error fetching GA records for SEO chart:", error);
      continue;
    }
    if (data?.length) {
      out.push(...data);
    }
  }
  return out;
}
