import type { InsightRecord } from "../../_shared/fbInsights.ts";

/** One campaign's totals over the refresh window. */
export type CampaignAggregate = {
  spend: number;
  leads: number;
  cost_per_lead: number;
  impressions: number;
  clicks: number;
  effective_status: string;
  campaign_name: string;
};

/** A report_alerts row. */
export type ReportAlert = {
  id: string;
  name: string;
  metric: string;
  operator?: string;
  threshold?: number;
  last_triggered_at?: string | null;
};

const PROBLEM_STATUSES = [
  "DISAPPROVED",
  "WITH_ISSUES",
  "PAUSED",
  "CAMPAIGN_PAUSED",
  "ADSET_PAUSED",
];

/** Spend, leads, impressions and clicks per campaign, with its CPL. */
export function campaignAggregates(
  campaignInsights: Array<InsightRecord>,
): Record<string, CampaignAggregate> {
  const aggregates: Record<string, CampaignAggregate> = {};
  for (const insight of campaignInsights) {
    const agg = (aggregates[insight.campaign_id] ||= {
      spend: 0,
      leads: 0,
      cost_per_lead: 0,
      impressions: 0,
      clicks: 0,
      effective_status: insight.effective_status || "",
      campaign_name: insight.campaign_name,
    });
    agg.spend += insight.spend;
    agg.leads += insight.leads;
    agg.impressions += insight.impressions;
    agg.clicks += insight.clicks;
    agg.effective_status = insight.effective_status || agg.effective_status;
  }
  for (const agg of Object.values(aggregates)) {
    agg.cost_per_lead = agg.leads > 0 ? agg.spend / agg.leads : 0;
  }
  return aggregates;
}

/** Whether the alert fired in the last 24 hours (once a day per alert). */
export function firedToday(alert: ReportAlert): boolean {
  if (!alert.last_triggered_at) {
    return false;
  }
  const hoursSince =
    (Date.now() - new Date(alert.last_triggered_at).getTime()) /
    (1000 * 60 * 60);
  return hoursSince < 24;
}

/**
 * The value that trips the alert for this campaign, or null: a problem
 * status for effective_status alerts, else the metric past its threshold.
 */
export function trippedValue(
  alert: ReportAlert,
  agg: CampaignAggregate,
): number | string | null {
  if (alert.metric === "effective_status") {
    return PROBLEM_STATUSES.includes(agg.effective_status)
      ? agg.effective_status
      : null;
  }
  const value =
    (agg as unknown as Record<string, number | undefined>)[alert.metric] || 0;
  const threshold = alert.threshold as number;
  const triggered =
    (alert.operator === ">" && value > threshold) ||
    (alert.operator === "<" && value < threshold) ||
    (alert.operator === ">=" && value >= threshold) ||
    (alert.operator === "<=" && value <= threshold);
  return triggered ? value : null;
}

/** The alert's Hebrew type for the automation. */
export function alertTypeLabel(metric: string): string {
  if (metric === "effective_status") {
    return "חסימת קמפיין";
  }
  if (metric === "cost_per_lead") {
    return "עלייה בעלות לליד";
  }
  return metric === "spend" ? "חריגה בהוצאות" : metric;
}
