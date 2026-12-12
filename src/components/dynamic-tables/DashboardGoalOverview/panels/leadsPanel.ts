import { goalCpl } from "@/lib/dashboardCombinedFigures";
import { moneyFormatters } from "@/lib/dashboardCurrencies";
import {
  formatGoalMoney,
  goalRowCurrency,
  goalRowsMoney,
} from "@/lib/dashboardGoalMoney";
import { goalSpend, type GoalPanel, type PanelInput } from "./panelInput";

/**
 * Spend, leads and cost per lead; when leads come from several platforms,
 * each platform's cost per lead under the figures.
 */
export function leadsPanel(input: PanelInput): GoalPanel {
  const { summary, leads, platformLabel, format, currencies } = input;
  const leadRows = summary.rows.filter((row) => row.goal === "leads");
  const perPlatform = leadRows
    .filter((row) => row.metrics.leads > 0)
    .map((row) => {
      const own = currencies.mixed
        ? moneyFormatters(goalRowCurrency(row.platform, currencies))
        : format;
      return `${platformLabel(row.platform).name} ${own.formatCurrency(goalCpl(row.metrics))}`;
    });
  const parts = goalRowsMoney(summary, "leads", currencies);
  return {
    goal: "leads",
    figures: [
      { label: "הוצאה", value: goalSpend(input, parts, "leads") },
      { label: "לידים", value: format.formatNumber(leads.leads) },
      {
        label: "עלות לליד",
        value: parts
          ? formatGoalMoney(parts, (m) => m.spend, { count: (m) => m.leads })
          : leads.cpl > 0
            ? format.formatCurrency(leads.cpl)
            : "-",
      },
    ],
    note:
      perPlatform.length > 1
        ? `לפי פלטפורמה: ${perPlatform.join(" · ")}`
        : null,
  };
}
