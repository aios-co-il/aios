import type { ReportCampaignGoal } from "@/lib/campaignGoals";
import type { DashboardCombinedSales } from "@/lib/dashboardCombinedFigures";
import type { DashboardCurrencies } from "@/lib/dashboardCurrencies";
import { formatGoalMoney, type GoalMoneyPart } from "@/lib/dashboardGoalMoney";
import type { DashboardGoalSummary } from "@/lib/dashboardGoalSummary";
import type { GoogleAdsFormatters } from "../../GoogleAdsCampaignSection/types";
import type { PlatformLabelOf } from "../../DashboardPlatformBreakdown/BreakdownCells";

/** One labelled figure of a summary card, already formatted. */
export type GoalFigure = { label: string; value: string };

/** One goal's panel: its figures and an optional line under them. */
export type GoalPanel = {
  goal: ReportCampaignGoal;
  figures: Array<GoalFigure>;
  note: string | null;
};

export type PanelInput = {
  summary: DashboardGoalSummary;
  sales: DashboardCombinedSales;
  leads: { leads: number; cpl: number };
  platformLabel: PlatformLabelOf;
  format: GoogleAdsFormatters;
  /** Each platform in its own currency; a goal's totals never add currencies. */
  currencies: DashboardCurrencies;
  /** Whether the sales are the store's (dashboardStore). */
  hasStore: boolean;
};

/** A goal's spend, per currency when its platforms' currencies differ. */
export function goalSpend(
  { summary, format }: PanelInput,
  parts: Array<GoalMoneyPart> | null,
  goal: ReportCampaignGoal,
): string {
  return parts
    ? formatGoalMoney(parts, (m) => m.spend)
    : format.formatCurrency(summary.goals[goal].spend);
}
