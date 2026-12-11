/** One report's fields, read from any of the names senders use. */
export type ReportFields = {
  tenant_id: string | null;
  client_id: string | null;
  agency_id: string | null;
  domain: string | null;
  report_type: string;
  report_date: string | null;
  report_data: unknown;
  metadata: unknown;
};

/** The result of one report in the webhook's answer. */
export type ReportResult = {
  success: boolean;
  id?: string;
  error?: string;
  domain?: string;
  action?: string;
};

/** Reads a report's fields; the report itself is its data when none is named. */
// deno-lint-ignore no-explicit-any
export function readReport(report: any): ReportFields {
  return {
    tenant_id: report.tenant_id || report.tenantId || null,
    client_id: report.client_id || report.clientId || null,
    agency_id: report.agency_id || report.agencyId || null,
    domain: report.domain || report.target || report.url || report.site || null,
    report_type:
      report.report_type || report.reportType || report.type || "general",
    report_date: report.report_date || report.reportDate || report.date || null,
    report_data:
      report.report_data || report.reportData || report.data || report,
    metadata: report.metadata || report.meta || {},
  };
}

/** The result for a report without a domain, naming the keys it had. */
// deno-lint-ignore no-explicit-any
export function missingDomain(report: any): ReportResult {
  return {
    success: false,
    error: `Missing domain. Send at least { "domain": "example.com", ... }. Got keys: ${Object.keys(report).join(", ")}`,
  };
}
