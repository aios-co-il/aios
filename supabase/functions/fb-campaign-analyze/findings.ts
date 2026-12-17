import type { Campaign, Insights } from "./response.ts";

type Recommendation = {
  action: string;
  reason: string;
  severity: string;
  candidate_ad_ids?: Array<
    Pick<AdRow, "ad_id" | "ad_name" | "cpl_7d" | "leads_7d">
  >;
};
import type { AdRow } from "./ads.ts";

/** What the anomaly and recommendation rules read. */
export type Signals = {
  meta: Campaign;
  cplToday: number | null;
  cpl7: number | null;
  freq: number;
  ctr7: number;
  ctr30: number;
};

/** Signals from the campaign and its 7- and 30-day insights rows. */
export function readSignals(
  meta: Campaign,
  cplToday: number | null,
  cpl7: number | null,
  last7: Insights | null,
  last30: Insights | null,
): Signals {
  const freq = Number(last7?.frequency || 0);
  const ctr7 = Number(last7?.ctr || 0);
  const ctr30 = Number(last30?.ctr || 0);
  return { meta, cplToday, cpl7, freq, ctr7, ctr30 };
}

/** Hebrew notes on what looks wrong with the campaign. */
export function findAnomalies(s: Signals): Array<string> {
  const { meta, cplToday, cpl7, freq, ctr7, ctr30 } = s;
  const anomalies: Array<string> = [];
  if (
    meta.effective_status &&
    !["ACTIVE", "CAMPAIGN_PAUSED", "PAUSED"].includes(meta.effective_status)
  ) {
    anomalies.push(`קמפיין במצב חריג: ${meta.effective_status}`);
  }
  if (meta.issues_info?.length) {
    anomalies.push(
      `Meta דיווחו על בעיות: ${JSON.stringify(meta.issues_info).slice(0, 200)}`,
    );
  }
  if (cplToday && cpl7 && cplToday > cpl7 * 1.5) {
    anomalies.push(
      `עלות לליד (CPL) היום (${cplToday.toFixed(1)}) חורגת ב-${((cplToday / cpl7 - 1) * 100).toFixed(0)}% מהממוצע השבועי`,
    );
  }
  if (freq > 3.5) {
    anomalies.push(`Frequency גבוה (${freq.toFixed(2)}) — שקול לרענן יצירה`);
  }
  if (ctr30 && ctr7 && ctr7 < ctr30 * 0.7) {
    anomalies.push(
      `שיעור ההקלקה (CTR) ירד ב-${(((ctr30 - ctr7) / ctr30) * 100).toFixed(0)}% מול 30 ימים`,
    );
  }
  return anomalies;
}

/** Suggested actions (pause, refresh, enable cheap paused ads); none runs here. */
export function recommend(
  s: Signals,
  ads: Array<AdRow>,
): Array<Recommendation> {
  const { cplToday, cpl7, freq, ctr7, ctr30 } = s;
  const recommendations: Array<Recommendation> = [];
  if (cplToday && cpl7 && cplToday > cpl7 * 2) {
    recommendations.push({
      action: "pause",
      reason: "עלות לליד (CPL) גבוהה פי 2 מהממוצע השבועי",
      severity: "high",
    });
  }
  if (freq > 4) {
    recommendations.push({
      action: "refresh_creative",
      reason: `frequency ${freq.toFixed(2)}`,
      severity: "medium",
    });
  }
  if (ctr7 && ctr30 && ctr7 < ctr30 * 0.5) {
    recommendations.push({
      action: "pause_or_refresh",
      reason: "שיעור הקלקה (CTR) קטסטרופלי",
      severity: "high",
    });
  }
  const pausedLowCpl = ads.filter(
    (a) =>
      a.effective_status === "PAUSED" && a.cpl_7d != null && a.leads_7d > 0,
  );
  if (pausedLowCpl.length) {
    recommendations.push({
      action: "enable_low_cpl_ads",
      reason: "מודעות מושבתות עם CPL נמוך — אפשר להדליק סלקטיבית אחרי אישור",
      severity: "medium",
      candidate_ad_ids: pausedLowCpl.slice(0, 10).map((a) => ({
        ad_id: a.ad_id,
        ad_name: a.ad_name,
        cpl_7d: a.cpl_7d,
        leads_7d: a.leads_7d,
      })),
    });
  }
  return recommendations;
}
