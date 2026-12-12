// Moving spent_usd: what steps spent, what they gave back, and what films really cost.
import { budgetOf, money, withBudget } from "./budget.ts";
import type { PaidTool } from "./budget-types.ts";

/** Records what a step spent, at the unit price it was checked at. */
export function spendBudget(
  payload: Record<string, unknown>,
  tool: PaidTool,
  units: number,
): Record<string, unknown> {
  const budget = budgetOf(payload);
  const price = Number(budget.unit_usd[tool]) || 0;
  const amount = price * Math.max(0, units);
  return withBudget(payload, {
    ...budget,
    spent_usd: Math.round((budget.spent_usd + amount) * 100) / 100,
    quoted_usd: {
      ...budget.quoted_usd,
      [tool]:
        Math.round((Number(budget.quoted_usd?.[tool] ?? 0) + amount) * 100) /
        100,
    },
  });
}

/** Gives back what a step reserved for pictures that were not made. */
export function refundBudget(
  payload: Record<string, unknown>,
  tool: PaidTool,
  units: number,
): Record<string, unknown> {
  const budget = budgetOf(payload);
  const price = Number(budget.unit_usd[tool]) || 0;
  const amount = Math.min(price * Math.max(0, units), budget.spent_usd);
  if (amount <= 0) {
    return payload;
  }
  return withBudget(payload, {
    ...budget,
    spent_usd: Math.round((budget.spent_usd - amount) * 100) / 100,
    quoted_usd: {
      ...budget.quoted_usd,
      [tool]: Math.max(
        0,
        Math.round((Number(budget.quoted_usd?.[tool] ?? 0) - amount) * 100) /
          100,
      ),
    },
  });
}

/**
 * What the films really cost replace their quotes once the render worker reports charges: while
 * runs are still in flight the larger of the two counts, and when they are done only the real
 * charge does. `run.usd` is every production of the project so far, so a film quoted since the
 * last settle counts on top of what that settle counted, and a quote given back since then comes
 * off it: spend, refund and settle each move spent_usd and this production part together, in
 * any order. Pictures stay at their quote.
 */
export function settleProduction(
  payload: Record<string, unknown>,
  run: { usd: number; inFlight: boolean },
): Record<string, unknown> {
  const budget = budgetOf(payload);
  const quoted = Number(budget.quoted_usd?.workshop_produce_video ?? 0);
  // Nothing to settle: no film was quoted or settled, and nothing was charged.
  if (quoted <= 0 && run.usd <= 0 && budget.production_usd === undefined) {
    return payload;
  }
  const real = money(run.usd);
  // A budget settled before production_quoted_usd was kept had all its quotes settled.
  const settledQuote =
    budget.production_quoted_usd ??
    (budget.production_usd !== undefined ? quoted : 0);
  // The production part of spent_usd now. Below zero past the last settle is a refund of a quote
  // that settle counted (refundBudget took it off spent_usd too), not a new quote.
  const before = (budget.production_usd ?? 0) + quoted - settledQuote;
  const counted = run.inFlight ? Math.max(before, real) : real;
  const spent = Math.max(0, budget.spent_usd - before + counted);
  return withBudget(payload, {
    ...budget,
    spent_usd: Math.round(spent * 100) / 100,
    production_usd: Math.round(counted * 100) / 100,
    production_quoted_usd: quoted,
  });
}
