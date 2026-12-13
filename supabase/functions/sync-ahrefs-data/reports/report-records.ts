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
  reports: Array<any> | null,
  target: string | undefined,
): Array<any> {
  const targetForFilter = bareDomain(target);
  const matched = (reports || []).filter(
    (report: any) =>
      !targetForFilter || bareDomain(report.domain) === targetForFilter,
  );
  return matched.length > 0 ? matched : reports || [];
}

/** One row per organic or tracked keyword, else one snapshot row. */
export function reportRecords(
  report: any,
  tableId: string,
  tenantId: string,
): Array<any> {
  const rd = report.report_data || {};
  const snapshot = rd.snapshot || {};
  const reportDate = report.report_date || report.received_at;
  const organicKeywords = Array.isArray(rd.organic_keywords)
    ? rd.organic_keywords
    : [];
  const trackedKeywords = Array.isArray(rd.tracked_keywords)
    ? rd.tracked_keywords
    : [];
  const allKeywords = [...organicKeywords, ...trackedKeywords];
  const row = (data: Record<string, unknown>) => ({
    table_id: tableId,
    tenant_id: tenantId,
    data,
  });

  if (allKeywords.length === 0) {
    return [
      row({
        domain: report.domain,
        dr: snapshot.dr,
        org_traffic: snapshot.org_traffic,
        org_keywords_top3: snapshot.org_keywords_top3,
        org_keywords_top10: snapshot.org_keywords_top10,
        org_keywords_total: snapshot.org_keywords_total,
        referring_domains: snapshot.referring_domains,
        backlinks_live: snapshot.backlinks_live,
        backlinks_all_time: snapshot.backlinks_all_time,
        report_date: reportDate,
      }),
    ];
  }
  return allKeywords.map((kw) =>
    row({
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
    }),
  );
}
