import type { Tables } from "../../_shared/database.types.ts";
import { reportRows } from "../../_shared/ahrefs/report-data.ts";
// The crm_records rows one stored ahrefs_reports snapshot becomes.

/** A domain without scheme, "www." or path (for matching reports). */
export function bareDomain(value: unknown): string {
  return String(value || "")
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .replace(/\/.*$/, "");
}

/** The reports whose domain is the target; all of them when none match. */
export function reportsForTarget(
  reports: Array<Tables<"ahrefs_reports">> | null,
  target: string | undefined,
): Array<Tables<"ahrefs_reports">> {
  const targetForFilter = bareDomain(target);
  const matched = (reports || []).filter(
    (report) =>
      !targetForFilter || bareDomain(report.domain) === targetForFilter,
  );
  return matched.length > 0 ? matched : reports || [];
}

/** One row per organic or tracked keyword, else one snapshot row. */
export function reportRecords(
  report: Tables<"ahrefs_reports">,
  tableId: string,
  tenantId: string,
) {
  return reportRows(
    report.report_data,
    { tableId, tenantId, domain: report.domain },
    report.report_date || report.received_at,
  );
}
