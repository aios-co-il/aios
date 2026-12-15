import { checkPeriodChange, checkTarget } from "./alertChecks";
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

/** Days in each period of the period-over-period comparisons. */
const PERIOD_DAYS: Record<string, number> = {
  week_over_week: 7,
  month_over_month: 30,
};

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
  return checkPeriodChange(alert, records, today, days);
}
