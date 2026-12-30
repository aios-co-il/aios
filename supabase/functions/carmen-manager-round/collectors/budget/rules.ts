/**
 * When a budget change is unusual. Defaults, overridden per tenant by
 * pulse_alert_rules.manager.budget.min_change_pct and min_change_amount.
 */
import { positive, record } from "../../../_shared/manager-round/settings.ts";

export type BudgetRules = {
  /** The smallest change, in percent of the old budget, that counts as large. */
  minChangePct: number;
  /** And its smallest size in the account's currency, so small budgets stay quiet. */
  minChangeAmount: number;
};

export const BUDGET_DEFAULTS: BudgetRules = {
  minChangePct: 30,
  minChangeAmount: 20,
};

/** An increase of this many percent goes out at once, whoever made it. */
const SHARP_INCREASE_PCT = 100;

/** Budget rules from stored pulse_alert_rules (any shape), with defaults. */
export function budgetRules(pulseAlertRules: unknown): BudgetRules {
  const budget = record(record(record(pulseAlertRules).manager).budget);
  return {
    minChangePct: positive(budget.min_change_pct, BUDGET_DEFAULTS.minChangePct),
    minChangeAmount: positive(
      budget.min_change_amount,
      BUDGET_DEFAULTS.minChangeAmount,
    ),
  };
}

/** The change in percent of the old budget; an old budget of 0 is a full increase. */
export function changePct(from: number, to: number): number {
  return from > 0 ? Math.round(((to - from) / from) * 100) : 100;
}

/** True when the change is large in percent and in money, up or down. */
export function isLargeChange(
  from: number,
  to: number,
  rules: BudgetRules,
): boolean {
  return (
    Math.abs(to - from) >= rules.minChangeAmount &&
    Math.abs(changePct(from, to)) >= rules.minChangePct
  );
}

/** True for an increase that doubles the budget or more. */
export function isSharpIncrease(from: number, to: number): boolean {
  return changePct(from, to) >= SHARP_INCREASE_PCT;
}
