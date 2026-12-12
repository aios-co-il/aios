import { unvaluedPurchaseCost } from "@/lib/dashboardCombinedFigures";
import {
  formatGoalMoney,
  formatSplitSalesMeasure,
  goalRowsMoney,
  goalSalesMoney,
} from "@/lib/dashboardGoalMoney";
import {
  goalSpend,
  type GoalFigure,
  type GoalPanel,
  type PanelInput,
} from "./panelInput";

/**
 * Spend, purchases and ROAS; cost per purchase instead of ROAS when the
 * purchases carry no value. The revenue goes under the figures.
 */
export function salesPanel(input: PanelInput): GoalPanel {
  const { summary, sales, format } = input;
  const money = goalSalesMoney(summary, input.hasStore, input.currencies);
  const purchaseCost = unvaluedPurchaseCost(sales);
  const label = purchaseCost !== null ? "עלות לרכישה" : "ROAS";
  const measure: GoalFigure =
    money.split || money.unmeasurable
      ? { label, value: formatSplitSalesMeasure(money, purchaseCost !== null) }
      : purchaseCost !== null
        ? { label, value: format.formatCurrency(purchaseCost) }
        : { label, value: sales.roas === null ? "-" : sales.roas.toFixed(2) };
  const revenue = money.split
    ? formatGoalMoney(money.split, (m) => m.revenue)
    : format.formatCurrency(sales.revenue);
  return {
    goal: "ecommerce",
    figures: [
      {
        label: "הוצאה",
        value: goalSpend(
          input,
          goalRowsMoney(summary, "ecommerce", input.currencies),
          "ecommerce",
        ),
      },
      { label: "רכישות", value: format.formatNumber(sales.purchases) },
      measure,
    ],
    note: sales.revenue > 0 ? `הכנסות: ${revenue}` : null,
  };
}
