import { asRecord, getString } from "../../_shared/provider-json.ts";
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
export function readReport(value: unknown): ReportFields {
  const report = asRecord(value);
  return {
    tenant_id:
      getString(report, "tenant_id") || getString(report, "tenantId") || null,
    client_id:
      getString(report, "client_id") || getString(report, "clientId") || null,
    agency_id:
      getString(report, "agency_id") || getString(report, "agencyId") || null,
    domain:
      getString(report, "domain") ||
      getString(report, "target") ||
      getString(report, "url") ||
      getString(report, "site") ||
      null,
    report_type:
      getString(report, "report_type") ||
      getString(report, "reportType") ||
      getString(report, "type") ||
      "general",
    report_date:
      getString(report, "report_date") ||
      getString(report, "reportDate") ||
      getString(report, "date") ||
      null,
    report_data:
      report.report_data || report.reportData || report.data || report,
    metadata: report.metadata || report.meta || {},
  };
}

/** The result for a report without a domain, naming the keys it had. */
export function missingDomain(report: unknown): ReportResult {
  return {
    success: false,
    error: `Missing domain. Send at least { "domain": "example.com", ... }. Got keys: ${Object.keys(asRecord(report)).join(", ")}`,
  };
}
