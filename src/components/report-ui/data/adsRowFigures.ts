import { getSpendFromData, hasAddToCartMetric } from "@/lib/adsMetrics";
import { adsRowOutcomes } from "@/lib/adsRowOutcomes";
import type { ReportCampaignGoal } from "@/lib/campaignGoals";
import {
  emptyReportFigures,
  type ReportFigures,
} from "../metrics/reportFigures";

/**
 * What one row adds, as summarizeDashboardGoals counts it: delivery and spend
 * always, results only those its goal is measured on (adsRowOutcomes).
 */
export function adsRowFigures(
  data: Record<string, unknown>,
  goal: ReportCampaignGoal,
): ReportFigures {
  const outcomes = adsRowOutcomes(data, goal);
  return {
    ...emptyReportFigures(),
    spend: getSpendFromData(data),
    impressions: Number(data.impressions) || 0,
    clicks: Number(data.clicks) || 0,
    ...outcomes,
    // A sales row that carries the field tracks add-to-cart, even at 0;
    // Google Ads rows never carry it.
    addToCartTracked: goal === "ecommerce" && hasAddToCartMetric(data),
  };
}
