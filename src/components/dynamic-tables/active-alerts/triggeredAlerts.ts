import { subDays } from "date-fns";

import { calculateMetric } from "./alertMetrics";
import {
  accountBlockReason,
  blocked,
  campaignBlockReason,
  isBlockingAlert,
} from "./blockReasons";
import {
  campaignName,
  groupRecordsByCampaign,
  latestRecord,
} from "./campaignRecords";
import type {
  AlertIntegrationSettings,
  AlertRecord,
  ReportAlert,
  TriggeredAlert,
} from "./types";

/** Days in each period of the period-over-period comparisons. */
const PERIOD_DAYS: Record<string, number> = {
  week_over_week: 7,
  month_over_month: 30,
};

/** Metrics where a higher value is worse for the advertiser. */
const COST_METRICS = ["cost_per_lead", "cpm"];

/**
 * The alerts that fire for a table's rows, per campaign: blocks first (an
 * account block, then campaigns Meta blocks), then period changes and targets.
 * Without rows only an account block can show (no rows may just mean no data).
 */
export function findTriggeredAlerts(
  alerts: Array<ReportAlert>,
  records: Array<AlertRecord>,
  integrationSettings: AlertIntegrationSettings | undefined,
  today: Date,
): Array<TriggeredAlert> {
  if (!alerts.length) {
    return [];
  }
  const triggered: Array<TriggeredAlert> = [];
  const accountBlock = accountBlockAlert(alerts, integrationSettings);
  if (accountBlock) {
    triggered.push(accountBlock);
  }
  if (records.length === 0) {
    return triggered;
  }
  const campaigns = Object.entries(groupRecordsByCampaign(records));
  for (const alert of alerts) {
    for (const [campaignId, campaignRecords] of campaigns) {
      const hit = checkCampaign(alert, campaignRecords, today);
      if (hit) {
        triggered.push({
          alert,
          campaignId,
          campaignName: campaignName(campaignRecords),
          ...hit,
        });
      }
    }
  }
  return triggered;
}

/** A blocking alert's banner for a blocked ad account, when the table has one. */
function accountBlockAlert(
  alerts: Array<ReportAlert>,
  settings: AlertIntegrationSettings | undefined,
): TriggeredAlert | null {
  const reason = accountBlockReason(
    settings?.account_status,
    settings?.account_disable_reason,
  );
  const alert = alerts.find(isBlockingAlert);
  if (!reason || !alert) {
    return null;
  }
  return { alert, ...blocked(reason) };
}

/** One alert checked against one campaign's rows. */
function checkCampaign(
  alert: ReportAlert,
  records: Array<AlertRecord>,
  today: Date,
): Omit<TriggeredAlert, "alert" | "campaignId" | "campaignName"> | null {
  if (isBlockingAlert(alert)) {
    const latest = latestRecord(records);
    const reason = campaignBlockReason(
      latest?.data?.effective_status,
      latest?.data?.configured_status,
    );
    return reason ? blocked(reason) : null;
  }
  const days = PERIOD_DAYS[alert.comparison_type];
  if (days === undefined) {
    return checkTarget(alert, records, today);
  }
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
function checkTarget(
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
