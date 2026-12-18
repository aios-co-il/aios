import { subDays } from "date-fns";

import { calculateMetric } from "./alertMetrics";
import type { AlertRecord, ReportAlert } from "./types";

/** Metrics where a higher value is worse for the advertiser. */
const COST_METRICS = ["cost_per_lead", "cpm"];

/** A period-over-period alert: the last `days` against the `days` before. */
export function checkPeriodChange(
  alert: ReportAlert,
  records: Array<AlertRecord>,
  today: Date,
  days: number,
) {
  const currentValue = calculateMetric(
    records,
    subDays(today, days),
    today,
    alert.metric,
  );
  const previousValue = calculateMetric(
    records,
    subDays(today, days * 2),
    subDays(today, days),
    alert.metric,
  );
  if (previousValue === 0) {
    return null;
  }
  const changePercent = ((currentValue - previousValue) / previousValue) * 100;
  const rose = alert.operator === "increase" && changePercent > alert.threshold;
  const fell =
    alert.operator === "decrease" && changePercent < -alert.threshold;
  if (!rose && !fell) {
    return null;
  }
  // Spend counts as a cost here, unlike in target alerts.
  const isCost = [...COST_METRICS, "spend"].includes(alert.metric);
  return {
    currentValue,
    previousValue,
    changePercent,
    isNegative: isCost ? rose : fell,
    isBlocking: false,
  };
}

/** A vs-target alert: the last 7 days' value against the threshold. */
export function checkTarget(
  alert: ReportAlert,
  records: Array<AlertRecord>,
  today: Date,
) {
  const currentValue = calculateMetric(
    records,
    subDays(today, 7),
    today,
    alert.metric,
  );
  const above = alert.operator === "above" && currentValue > alert.threshold;
  const below = alert.operator === "below" && currentValue < alert.threshold;
  if (!above && !below) {
    return null;
  }
  const isCost = COST_METRICS.includes(alert.metric);
  return {
    currentValue,
    previousValue: alert.threshold,
    changePercent: ((currentValue - alert.threshold) / alert.threshold) * 100,
    isNegative: alert.operator === "above" ? isCost : !isCost,
    isBlocking: false,
  };
}
