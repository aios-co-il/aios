/* eslint-disable @typescript-eslint/no-explicit-any -- untyped ahrefs_reports rows */
import { supabase } from "@/integrations/supabase/client";
import { normalizeDomain } from "./seoReportScope";
import type { CategoryTable } from "./types";

/** The reports of the target domain, or all reports when none match. */
function reportsForDomain(reports: Array<any>, target: string): Array<any> {
  const matching = target
    ? reports.filter((r: any) => normalizeDomain(r.domain) === target)
    : reports;
  return matching.length > 0 ? matching : reports;
}

/** One crm_records row per keyword of a report. */
function keywordRecords(t: CategoryTable, report: any, keywords: Array<any>) {
  const snapshot = report.report_data?.snapshot || {};
  const reportDate = report.report_date || report.received_at;
  return keywords.map((kw) => ({
    table_id: t.id,
    tenant_id: t.tenant_id,
    data: {
      keyword: String(kw.keyword || ""),
      position: kw.position ?? null,
      position_prev_month: kw.position_prev_month ?? null,
      position_change:
        kw.position_prev_month != null && kw.position != null
          ? kw.position_prev_month - kw.position
          : null,
      traffic: kw.traffic ?? 0,
      traffic_prev_month: kw.traffic_prev_month ?? 0,
      volume: kw.volume ?? 0,
      kd: kw.kd ?? null,
      cpc: kw.cpc ?? null,
      url: kw.url ?? "",
      domain: report.domain,
      dr: snapshot.dr,
      report_date: reportDate,
    },
  }));
}

/** The one summary crm_records row of a report without keywords. */
function snapshotRecord(t: CategoryTable, report: any) {
  const snapshot = report.report_data?.snapshot || {};
  return {
    table_id: t.id,
    tenant_id: t.tenant_id,
    data: {
      domain: report.domain,
      dr: snapshot.dr,
      org_traffic: snapshot.org_traffic,
      org_keywords_top3: snapshot.org_keywords_top3,
      org_keywords_top10: snapshot.org_keywords_top10,
      org_keywords_total: snapshot.org_keywords_total,
      referring_domains: snapshot.referring_domains,
      backlinks_live: snapshot.backlinks_live,
      backlinks_all_time: snapshot.backlinks_all_time,
      report_date: report.report_date || report.received_at,
    },
  };
}

/**
 * Builds the table's crm_records rows from the target domain's reports:
 * one per organic or tracked keyword, or, with `withSnapshotRows`, one
 * summary row for a report without keywords.
 */
export function buildAhrefsRecords(
  t: CategoryTable,
  reports: Array<any>,
  target: string,
  withSnapshotRows: boolean,
): Array<any> {
  const records: Array<any> = [];
  for (const report of reportsForDomain(reports, target)) {
    const rd = report.report_data || {};
    const keywords = [
      ...(Array.isArray(rd.organic_keywords) ? rd.organic_keywords : []),
      ...(Array.isArray(rd.tracked_keywords) ? rd.tracked_keywords : []),
    ];
    if (keywords.length > 0) {
      records.push(...keywordRecords(t, report, keywords));
    } else if (withSnapshotRows) {
      records.push(snapshotRecord(t, report));
    }
  }
  return records;
}

/** Replaces the table's crm_records, inserting in batches of 500. */
export async function replaceTableRecords(
  tableId: string,
  records: Array<any>,
): Promise<void> {
  await supabase
    .from("crm_records" as any)
    .delete()
    .eq("table_id", tableId);
  for (let i = 0; i < records.length; i += 500) {
    const { error: insertError } = await supabase
      .from("crm_records" as any)
      .insert(records.slice(i, i + 500));
    if (insertError) {
      throw insertError;
    }
  }
}
