import { formatGoalMoney, goalRowsMoney } from "@/lib/dashboardGoalMoney";
import { goalSpend, type GoalPanel, type PanelInput } from "./panelInput";

/** Spend, clicks and cost per click. */
export function trafficPanel(input: PanelInput): GoalPanel {
  const { summary, format } = input;
  const traffic = summary.goals.traffic;
  const parts = goalRowsMoney(summary, "traffic", input.currencies);
  return {
    goal: "traffic",
    figures: [
      { label: "הוצאה", value: goalSpend(input, parts, "traffic") },
      { label: "קליקים", value: format.formatNumber(traffic.clicks) },
      {
        label: "עלות לקליק",
        value: parts
          ? formatGoalMoney(parts, (m) => m.spend, {
              count: (m) => m.clicks,
              unitCost: true,
            })
          : traffic.clicks > 0
            ? format.formatUnitCost(traffic.spend / traffic.clicks)
            : "-",
      },
    ],
    note: null,
  };
}
