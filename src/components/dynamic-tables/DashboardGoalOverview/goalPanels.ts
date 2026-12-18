import {
  REPORT_CAMPAIGN_GOALS,
  type ReportCampaignGoal,
} from "@/lib/campaignGoals";
import { leadsPanel } from "./panels/leadsPanel";
import type { GoalPanel, PanelInput } from "./panels/panelInput";
import { salesPanel } from "./panels/salesPanel";
import { trafficPanel } from "./panels/trafficPanel";

export type { GoalFigure, GoalPanel } from "./panels/panelInput";

/** A panel per goal that has campaigns, in report order. */
export function goalPanels(input: PanelInput): Array<GoalPanel> {
  const present = new Set(input.summary.rows.map((row) => row.goal));
  return REPORT_CAMPAIGN_GOALS.filter((goal) => present.has(goal)).map((goal) =>
    PANELS[goal](input),
  );
}

const PANELS: Record<ReportCampaignGoal, (input: PanelInput) => GoalPanel> = {
  ecommerce: salesPanel,
  leads: leadsPanel,
  traffic: trafficPanel,
};
