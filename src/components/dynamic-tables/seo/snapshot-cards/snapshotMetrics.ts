/* eslint-disable @typescript-eslint/no-explicit-any -- loose snapshot and keyword rows */
import { countAtOrBelow, getVal, mergeLiveKeywords } from "./snapshotValues";

/** What the cards read. */
export interface SnapshotMetricsInput {
  snapshot: Record<string, any>;
  prevMonth: Record<string, any>;
  campaignStart: Record<string, any>;
  gaOrganicSessions?: number | null;
  gaOrganicSessionsPrev?: number | null;
  trackedKeywords?: Array<any>;
  organicKeywords?: Array<any>;
}

/** One card definition: the snapshot keys it reads, its label and icon. */
type MetricDef = {
  keys: Array<string>;
  label: string;
  icon: string;
  isOrganic: boolean;
  override: number | undefined;
};

/** Keyword counts: live lists win over the snapshot where they know better. */
function keywordCounts(input: SnapshotMetricsInput) {
  const liveList = mergeLiveKeywords(
    input.trackedKeywords,
    input.organicKeywords,
  );
  const liveTop3 = countAtOrBelow(liveList, 3);
  const liveTop20 = countAtOrBelow(liveList, 20);
  const snapTop3 = getVal(input.snapshot, "org_keywords_top3");
  const top3 = liveTop3 > (snapTop3 ?? 0) ? liveTop3 : snapTop3;
  // There is no historical org_keywords_top20 field. Use the merged live keyword
  // rows so a Top 10 snapshot is never mislabeled as Top 20.
  const top20 = liveList.length > 0 ? liveTop20 : undefined;
  const snapTotal = getVal(input.snapshot, "org_keywords_total");
  const total =
    liveList.length > 0 && (!snapTotal || snapTotal === 0)
      ? liveList.length
      : snapTotal;
  return { top3, top20, total };
}

/** One card definition. */
function def(
  keys: Array<string>,
  label: string,
  icon: string,
  override?: number,
  isOrganic = false,
): MetricDef {
  return { keys, label, icon, isOrganic, override };
}

/** The card definitions, in display order. */
function metricDefs(input: SnapshotMetricsInput): Array<MetricDef> {
  const { top3, top20, total } = keywordCounts(input);
  return [
    def(["domain_rating", "dr"], "דירוג דומיין (DR)", "🏆"),
    def(["org_traffic"], "תנועה אורגנית", "📈", undefined, true),
    def(["org_keywords_top3"], "מילות מפתח (Top 3)", "🥇", top3),
    def(["org_keywords_top20"], "מילות מפתח (Top 20)", "🏆", top20),
    def(["org_keywords_total"], "סה״כ מילות מפתח", "🔑", total),
    def(
      ["referring_domains", "referring_domains_all_time"],
      "דומיינים מפנים",
      "🔗",
    ),
    def(["backlinks_live"], "קישורים נכנסים (פעילים)", "🌐"),
    def(["backlinks_all_time"], "קישורים נכנסים (כולל)", "📊"),
  ];
}

/** The cards to show: each metric's value (GA sessions for organic traffic when known). */
export function buildSnapshotMetrics(input: SnapshotMetricsInput) {
  return metricDefs(input)
    .map((m) => {
      if (m.isOrganic && input.gaOrganicSessions != null) {
        return {
          ...m,
          value: input.gaOrganicSessions,
          prevValue: input.gaOrganicSessionsPrev ?? undefined,
          campaignValue: undefined,
          gaSource: true,
        };
      }
      return {
        ...m,
        value:
          m.override !== undefined
            ? m.override
            : getVal(input.snapshot, ...m.keys),
        prevValue: getVal(input.prevMonth, ...m.keys),
        campaignValue: getVal(input.campaignStart, ...m.keys),
        gaSource: false,
      };
    })
    .filter((m) => m.value !== undefined);
}
