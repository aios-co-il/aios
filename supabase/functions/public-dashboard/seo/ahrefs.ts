import type { DashboardDb } from "../http.ts";

/** The client's 50 newest Ahrefs reports, by report date. */
export async function loadAhrefsReports(
  supabase: DashboardDb,
  clientId: string | null,
): Promise<Array<Record<string, unknown>>> {
  if (!clientId) {
    return [];
  }
  const { data: reports } = await supabase
    .from("ahrefs_reports")
    .select(
      "id, domain, report_date, report_type, report_data, comparison_data, received_at",
    )
    .eq("client_id", clientId)
    .order("report_date", { ascending: false })
    .limit(50);
  return reports || [];
}
