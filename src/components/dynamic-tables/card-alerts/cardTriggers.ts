import { subDays } from "date-fns";

import { calculateMetric } from "../active-alerts/alertMetrics";
import { blocked, isBlockingAlert } from "../active-alerts/blockReasons";
import {
  groupRecordsByCampaign,
  latestRecord,
} from "../active-alerts/campaignRecords";
import type {
  AlertIntegrationSettings,
  AlertRecord,
  ReportAlert,
  TriggeredAlert,
} from "../active-alerts/types";
import { shortAccountReason, shortCampaignReason } from "./shortBlockReasons";

/** Days in each period of the period-over-period comparisons. */
const PERIOD_DAYS: Record<string, number> = {
  week_over_week: 7,
  month_over_month: 30,
};

/** Metrics where a higher value is worse for the advertiser. */
const COST_METRICS = ["cost_per_lead", "cpm"];

/**
 * The alerts a table card shows: blocks per campaign (and an account block,
 * even without rows), and metric alerts over the whole table, not per campaign.
 */
export function findCardAlerts(
  alerts: Array<ReportAlert>,
  records: Array<AlertRecord>,
  integrationSettings: AlertIntegrationSettings | undefined,
  today: Date,
): Array<TriggeredAlert> {
  const triggered: Array<TriggeredAlert> = [];
  const accountReason = shortAccountReason(integrationSettings);
  const blockingAlert = alerts.find(isBlockingAlert);
  if (accountReason && blockingAlert) {
    triggered.push({ alert: blockingAlert, ...blocked(accountReason) });
  }
  if (!alerts.length || records.length === 0) {
    return triggered;
  }
  const campaigns = Object.values(groupRecordsByCampaign(records));
  for (const alert of alerts) {
    if (isBlockingAlert(alert)) {
      triggered.push(...campaignBlocks(alert, campaigns));
      continue;
    }
    const hit = metricAlert(alert, records, today);
    if (hit) {
      triggered.push(hit);
    }
  }
  return triggered;
}

/** A block badge for each campaign whose latest row Meta marks as blocked. */
function campaignBlocks(
  alert: ReportAlert,
  campaigns: Array<Array<AlertRecord>>,
): Array<TriggeredAlert> {
  return campaigns.flatMap((records) => {
    const latest = latestRecord(records);
    const reason = shortCampaignReason(
      latest?.data?.effective_status,
      latest?.data?.configured_status,
    );
    const data = records[0]?.data;
    const campaignName = (data?.campaign_name ||
      data?.campaignName ||
      "") as string;
    return reason ? [{ alert, campaignName, ...blocked(reason) }] : [];
  });
}

/** A metric alert over all rows: period change, or the last 7 days vs target. */
function metricAlert(
  alert: ReportAlert,
  records: Array<AlertRecord>,
  today: Date,
): TriggeredAlert | null {
  const days = PERIOD_DAYS[alert.comparison_type] ?? 7;
  const currentValue = calculateMetric(
    records,
    subDays(today, days),
    today,
    alert.metric,
  );
  if (PERIOD_DAYS[alert.comparison_type] === undefined) {
    const above = alert.operator === "above" && currentValue > alert.threshold;
    const below = alert.operator === "below" && currentValue < alert.threshold;
    if (!above && !below) {
      return null;
    }
    const isCost = COST_METRICS.includes(alert.metric);
    return {
      alert,
      currentValue,
      previousValue: alert.threshold,
      changePercent: ((currentValue - alert.threshold) / alert.threshold) * 100,
      isNegative: alert.operator === "above" ? isCost : !isCost,
      isBlocking: false,
    };
  }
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
  // Unlike the table banner, only a rising cost is bad news on the card.
  const isNegative = rose && [...COST_METRICS, "spend"].includes(alert.metric);
  return {
    alert,
    currentValue,
    previousValue,
    changePercent,
    isNegative,
    isBlocking: false,
  };
}
