import { format } from "date-fns";
import type {
  OrganicKeyword,
  SeoReportData,
  SeoSnapshot,
  TrafficPoint,
} from "./seoReportTypes";

/** One headline number card. */
export interface SnapshotMetric {
  label: string;
  value: string | number | null | undefined;
  icon: string;
}

/** Builds the headline cards, skipping numbers the report lacks. */
export function buildSnapshotMetrics(
  snapshot: SeoSnapshot,
): Array<SnapshotMetric> {
  return [
    { label: "דירוג דומיין (DR)", value: snapshot.dr, icon: "🏆" },
    {
      label: "תנועה אורגנית",
      value: snapshot.org_traffic?.toLocaleString(),
      icon: "📈",
    },
    {
      label: "מילות מפתח (Top 3)",
      value: snapshot.org_keywords_top3,
      icon: "🥇",
    },
    {
      label: "מילות מפתח (Top 10)",
      value: snapshot.org_keywords_top10,
      icon: "🔟",
    },
    {
      label: "סה״כ מילות מפתח",
      value: snapshot.org_keywords_total,
      icon: "🔑",
    },
    { label: "דומיינים מפנים", value: snapshot.referring_domains, icon: "🔗" },
    {
      label: "קישורים נכנסים (פעילים)",
      value: snapshot.backlinks_live?.toLocaleString(),
      icon: "🌐",
    },
    {
      label: "קישורים נכנסים (כולל)",
      value: snapshot.backlinks_all_time?.toLocaleString(),
      icon: "📊",
    },
  ].filter((m) => m.value !== undefined && m.value !== null);
}

/** The parts of a stored report the dialog shows. */
export interface SeoReportSections {
  snapshotMetrics: Array<SnapshotMetric>;
  chartData: Array<{ date: string; traffic: number }>;
  organicKeywords: Array<OrganicKeyword>;
}

/** Splits a report body into headline cards, chart points and keywords. */
export function readReportSections(
  reportData: SeoReportData | null | undefined,
): SeoReportSections {
  const snapshot = reportData?.snapshot || {};
  const trafficHistory: Array<TrafficPoint> = Array.isArray(
    reportData?.traffic_history,
  )
    ? reportData.traffic_history
    : [];
  const organicKeywords: Array<OrganicKeyword> = Array.isArray(
    reportData?.organic_keywords,
  )
    ? reportData.organic_keywords
    : [];
  return {
    snapshotMetrics: buildSnapshotMetrics(snapshot),
    chartData: trafficHistory.map((item) => ({
      date: item.date ? format(new Date(item.date), "MM/yy") : "",
      traffic: item.traffic || 0,
    })),
    organicKeywords,
  };
}

/** Names the report table after the client, adding the domain when it differs. */
export function seoTableName(domain: string, clientName: string): string {
  const domainMatchesName =
    domain &&
    clientName &&
    domain.toLowerCase().includes(clientName.toLowerCase());
  return domain && !domainMatchesName
    ? `${clientName} - ${domain}`
    : clientName;
}
