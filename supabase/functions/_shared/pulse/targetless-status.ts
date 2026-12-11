import type { PulseCostRules } from "./cost-rules.ts";
import { evaluateTargetlessCostTrend } from "./targetless-cost-trend.ts";
import {
  pulseMeasuredKind,
  pulseTargetKindLabel,
  pulseTargetSourceLabel,
  type PulseTarget,
} from "./targets/kinds.ts";

/** A campaign's pulse status: colour, tier, why, and whether it alerts on WhatsApp. */
export type PulseCampaignStatus = {
  status: "healthy" | "warning" | "critical";
  tier: "normal" | "watch" | "exception";
  reason: string;
  alertEligible: boolean;
};

/** The baseline a target-less trend is judged on: real outcomes and spending days. */
export type BaselineGuard = { outcomes: number | null; days: number };

/**
 * The baseline must be solid before a trend without a target can alert: its real
 * (unscaled) outcomes and the number of days that actually spent.
 */
export function measureBaselineGuard<Row extends { data: { date?: unknown } }>(
  rows: Array<Row>,
  outcomes: number | null,
  spendOf: (row: Row) => number,
): BaselineGuard {
  const days = new Set(
    rows.filter((row) => spendOf(row) > 0).map((row) => row.data.date),
  ).size;
  return { outcomes, days };
}

/**
 * The reasons for a campaign judged against its target. An approved target and
 * Carmen's market target alert the same way; the reason says which one it was,
 * so people know when the bar is Carmen's estimate. A breach names the 7-day
 * result next to the target, so the target is never read as the result.
 */
export function targetStatusReasons(
  target: Pick<PulseTarget, "kind" | "value" | "source">,
  actual: number | null = null,
): { breach: string; drift: string; within: string } {
  const kind = pulseTargetKindLabel(target.kind);
  const figures =
    actual === null
      ? `יעד ${kind} ${target.value}`
      : `בפועל ${kind} ${roundFigure(actual)} מול יעד ${target.value}`;
  if (target.source !== "carmen_market") {
    return {
      breach: `חריגה מתמשכת מהיעד המאושר: ${figures}`,
      drift: `חריגה מהיעד המאושר ב־7 ימים (${figures}); נדרשת התמדה לפני התראה`,
      within: "התוצאה בתוך היעד המאושר",
    };
  }
  const label = pulseTargetSourceLabel("carmen_market");
  return {
    breach: `חריגה מתמשכת מול ${label}: ${figures}`,
    drift: `חריגה מול ${label} ב־7 ימים (${figures}); נדרשת התמדה לפני התראה`,
    within: `התוצאה בתוך ${label}`,
  };
}

/** A result as people read it: at most two decimals, no trailing zeros. */
function roundFigure(value: number): string {
  return String(Math.round(value * 100) / 100);
}

/**
 * Spend with no result at all in the last 3 days has no cost per result, and is
 * worse than any rise, so it counts past every threshold (the 7-day window,
 * minimum spend and baseline guards still decide). Days with 0 results add up
 * to 0, as the report counts them (goalResultCount).
 */
export function noResultsIn3Days(
  current3: { spend: number; outcomes: number | null },
  useRoas: boolean,
): boolean {
  return !useRoas && current3.spend > 0 && !(Number(current3.outcomes) > 0);
}

/**
 * The status of a campaign without a target (or whose target has no current
 * value to compare), from its trend against the baseline and the cost rules.
 */
export function targetlessStatus(input: {
  goal: string;
  trend3: number | null;
  trend7: number | null;
  spend7d: number;
  guard: BaselineGuard;
  rules: PulseCostRules;
  target: Pick<PulseTarget, "source" | "kind"> | null;
}): PulseCampaignStatus {
  const verdict = evaluateTargetlessCostTrend({
    metric: pulseMeasuredKind(input.goal, input.target?.kind),
    trend3: input.trend3,
    trend7: input.trend7,
    spend7d: input.spend7d,
    baselineOutcomes: input.guard.outcomes,
    baselineDays: input.guard.days,
    rules: input.rules,
  });
  if (verdict.level === "exception" && verdict.reason) {
    // Red only when the alert is sent: while the tenant keeps target-less alerts
    // off, the exception is yellow everywhere (dashboard, digest, client status).
    return {
      status: verdict.alertEligible ? "critical" : "warning",
      tier: "exception",
      reason: verdict.reason,
      alertEligible: verdict.alertEligible,
    };
  }
  if (verdict.level === "watch" && verdict.reason) {
    return {
      status: "warning",
      tier: "watch",
      reason: verdict.reason,
      alertEligible: false,
    };
  }
  return {
    status: "healthy",
    tier: "normal",
    reason: healthyReason(input.target),
    alertEligible: false,
  };
}

/** Nothing stands out: within the target, or no target to compare with. */
function healthyReason(target: Pick<PulseTarget, "source"> | null): string {
  if (!target) {
    return "לא זוהתה חריגה; אין יעד להשוואה";
  }
  return target.source === "carmen_market"
    ? `בתוך ${pulseTargetSourceLabel("carmen_market")}`
    : "בתוך היעד המאושר";
}
