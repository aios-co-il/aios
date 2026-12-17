import { asRecord } from "../provider-json.ts";
import { z } from "npm:zod@3.25.76";
import type { TablesInsert } from "../database.types.ts";

const metric = z.union([z.string(), z.number()]).nullish();
const keyword = z.object({
  keyword: metric,
  position: metric,
  position_prev_month: metric,
  traffic: metric,
  traffic_prev_month: metric,
  volume: metric,
  kd: metric,
  cpc: metric,
  url: metric,
});
const snapshot = z.object({
  dr: metric,
  org_traffic: metric,
  org_keywords_top3: metric,
  org_keywords_top10: metric,
  org_keywords_total: metric,
  referring_domains: metric,
  backlinks_live: metric,
  backlinks_all_time: metric,
});
const storedKeywords = z.preprocess(
  (value) => (Array.isArray(value) ? value : []),
  z.array(keyword),
);
const report = z.object({
  snapshot: z.preprocess(asRecord, snapshot),
  organic_keywords: storedKeywords,
  tracked_keywords: storedKeywords,
});

/** Stored Ahrefs report values retain numeric text until the consuming calculation. */
export function readReportData(value: unknown) {
  return report.parse(asRecord(value));
}

/** The CRM rows shared by webhook intake and stored-report refresh. */
export function reportRows(
  value: unknown,
  ids: { tableId: string; tenantId: string; domain: string },
  reportDate: string,
): Array<TablesInsert<"crm_records">> {
  const rd = readReportData(value);
  const base = { table_id: ids.tableId, tenant_id: ids.tenantId };
  const keywords = [...rd.organic_keywords, ...rd.tracked_keywords];
  if (!keywords.length) {
    return [
      {
        ...base,
        data: {
          domain: ids.domain,
          dr: rd.snapshot.dr,
          org_traffic: rd.snapshot.org_traffic,
          org_keywords_top3: rd.snapshot.org_keywords_top3,
          org_keywords_top10: rd.snapshot.org_keywords_top10,
          org_keywords_total: rd.snapshot.org_keywords_total,
          referring_domains: rd.snapshot.referring_domains,
          backlinks_live: rd.snapshot.backlinks_live,
          backlinks_all_time: rd.snapshot.backlinks_all_time,
          report_date: reportDate,
        },
      },
    ];
  }
  return keywords.map((kw) => ({
    ...base,
    data: {
      keyword: String(kw.keyword || ""),
      position: kw.position ?? null,
      position_prev_month: kw.position_prev_month ?? null,
      position_change:
        kw.position_prev_month != null && kw.position != null
          ? Number(kw.position_prev_month) - Number(kw.position)
          : null,
      traffic: kw.traffic ?? 0,
      traffic_prev_month: kw.traffic_prev_month ?? 0,
      volume: kw.volume ?? 0,
      kd: kw.kd ?? null,
      cpc: kw.cpc ?? null,
      url: kw.url ?? "",
      domain: ids.domain,
      dr: rd.snapshot.dr,
      report_date: reportDate,
    },
  }));
}
