import type { StoredRow } from "../share.ts";

/** An ahrefs_reports row as public-table selects it. */
export type AhrefsReportRow = StoredRow & {
  domain?: string | null;
  report_data?: unknown;
};

/** Strip bulky fields from Ahrefs reports for anonymous share links. Keywords stay intact. */
export function trimAhrefsReportsForPublic(
  reports: Array<AhrefsReportRow>,
): Array<StoredRow> {
  return (reports || []).map((report, index) => {
    if (!report?.report_data || typeof report.report_data !== "object") {
      return report;
    }
    const rd = report.report_data as StoredRow;
    const trimmedRd: Record<string, unknown> = {};
    for (const key of [
      "domain",
      "snapshot",
      "snapshot_prev_month",
      "snapshot_prev",
      "snapshot_campaign_start",
      "campaign_start_date",
      "organic_keywords",
      "tracked_keywords",
      "project_name",
    ]) {
      if (rd[key] !== undefined) {
        trimmedRd[key] = rd[key];
      }
    }
    // HTML deck only on the default (latest) report — same as typical public view.
    if (index === 0 && typeof rd.html === "string" && rd.html.trim()) {
      trimmedRd.html = rd.html;
    }
    return {
      id: report.id,
      domain: report.domain,
      report_type: report.report_type,
      report_date: report.report_date,
      received_at: report.received_at,
      metadata: report.metadata,
      report_data: trimmedRd,
      comparison_data: index === 0 ? report.comparison_data : null,
    };
  });
}
