/**
 * The crm_records rows a report becomes: one per organic or tracked keyword,
 * or a single overview row from the snapshot when it has no keywords.
 */
// deno-lint-ignore-file no-explicit-any

/** A keyword row's data. */
function keywordData(kw: any, domain: string, dr: unknown, reportDate: string) {
  return {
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
    domain,
    dr,
    report_date: reportDate,
  };
}

/** The overview row's data, from the report's snapshot. */
function overviewData(snapshot: any, domain: string, reportDate: string) {
  return {
    domain,
    dr: snapshot.dr,
    org_traffic: snapshot.org_traffic,
    org_keywords_top3: snapshot.org_keywords_top3,
    org_keywords_top10: snapshot.org_keywords_top10,
    org_keywords_total: snapshot.org_keywords_total,
    referring_domains: snapshot.referring_domains,
    backlinks_live: snapshot.backlinks_live,
    backlinks_all_time: snapshot.backlinks_all_time,
    report_date: reportDate,
  };
}

/** The keywords a report carries (organic first, then tracked). */
export function reportKeywords(rd: any): Array<any> {
  const organicKeywords = Array.isArray(rd.organic_keywords)
    ? rd.organic_keywords
    : [];
  const trackedKeywords = Array.isArray(rd.tracked_keywords)
    ? rd.tracked_keywords
    : [];
  return [...organicKeywords, ...trackedKeywords];
}

/** The rows for one table. */
export function recordRows(
  keywords: Array<any>,
  snapshot: any,
  ids: { tableId: string; tenantId: string; domain: string },
  reportDate: string,
): Array<any> {
  const base = { table_id: ids.tableId, tenant_id: ids.tenantId };
  if (keywords.length > 0) {
    return keywords.map((kw) => ({
      ...base,
      data: keywordData(kw, ids.domain, snapshot.dr, reportDate),
    }));
  }
  return [{ ...base, data: overviewData(snapshot, ids.domain, reportDate) }];
}
