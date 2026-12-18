import type { ShareDb } from "../http.ts";
import type { StoredRow } from "../share.ts";
import { trimAhrefsReportsForPublic } from "./ahrefs-reports.ts";
import { filterSeoReportsByDomain } from "../../_shared/seo/domain.ts";

/**
 * The twelve newest Ahrefs reports in the accessible tenants (the client's
 * when known), those of the target domain first, trimmed for a public link.
 * A read error is logged and returns none.
 */
export async function fetchPublicAhrefsReports(
  supabase: ShareDb,
  tenants: Array<string>,
  targetClientId: string | null,
  targetDomain: string | null,
): Promise<Array<StoredRow>> {
  let reportsQuery = supabase
    .from("ahrefs_reports")
    .select(
      "id, domain, report_type, report_date, received_at, report_data, comparison_data, metadata",
    )
    .in("tenant_id", tenants)
    .order("received_at", { ascending: false })
    .order("report_date", { ascending: false, nullsFirst: false })
    .limit(12);
  if (targetClientId) {
    reportsQuery = reportsQuery.eq("client_id", targetClientId);
  }
  const { data: ahrefsReportsRaw, error: reportsErr } = await reportsQuery;
  if (reportsErr) {
    console.error("Error fetching ahrefs reports:", reportsErr);
  }
  return trimAhrefsReportsForPublic(
    filterSeoReportsByDomain(ahrefsReportsRaw || [], targetDomain),
  );
}
