import { format } from "date-fns";

import type { AlertRecord } from "./types";

/** The keys each metric is stored under, first match wins per row. */
const METRIC_KEYS: Record<string, Array<string>> = {
  spend: ["spend", "amount_spent", "Spend"],
  leads: ["leads", "results", "Leads"],
  impressions: ["impressions", "Impressions"],
  clicks: ["clicks", "link_clicks", "Clicks"],
};

/** Hebrew labels of the alert metrics. */
export const METRIC_LABELS: Record<string, string> = {
  cost_per_lead: "עלות לליד",
  spend: "הוצאות",
  leads: "לידים",
  impressions: "חשיפות",
  clicks: "קליקים",
  ctr: "CTR",
  cpm: "CPM",
  account_status: "סטטוס חשבון",
};

/**
 * A metric over the rows dated from `startDate` up to, not including,
 * `endDate`, so consecutive periods do not overlap. Ratios (cost per lead,
 * CPM, CTR) divide the period's totals; other metrics sum.
 */
export function calculateMetric(
  records: Array<AlertRecord>,
  startDate: Date,
  endDate: Date,
  metric: string,
): number {
  const startStr = format(startDate, "yyyy-MM-dd");
  const endStr = format(endDate, "yyyy-MM-dd");
  const inPeriod = records.filter((record) => {
    const date = recordDate(record);
    return Boolean(date) && date >= startStr && date < endStr;
  });
  if (inPeriod.length === 0) {
    return 0;
  }
  if (metric === "cost_per_lead") {
    return ratio(inPeriod, "spend", "leads", 1);
  }
  if (metric === "cpm") {
    return ratio(inPeriod, "spend", "impressions", 1000);
  }
  if (metric === "ctr") {
    return ratio(inPeriod, "clicks", "impressions", 100);
  }
  return sumFirstNumeric(inPeriod, METRIC_KEYS[metric] || [metric]);
}

/** A row's report date (`date`, or `Date` from older syncs), or "". */
export function recordDate(record: AlertRecord | null | undefined): string {
  return ((record?.data?.date || record?.data?.Date) as string) || "";
}

/** A value as the alert banner shows it for its metric. */
export function formatValue(value: number, metric: string): string {
  if (metric === "ctr") {
    return `${value.toFixed(2)}%`;
  }
  if (metric === "cost_per_lead" || metric === "cpm" || metric === "spend") {
    return `₪${value.toFixed(2)}`;
  }
  if (metric === "impressions" || metric === "clicks" || metric === "leads") {
    return value.toLocaleString();
  }
  return value.toFixed(2);
}

/** Total of one metric over total of another, scaled; 0 without a denominator. */
function ratio(
  records: Array<AlertRecord>,
  numerator: string,
  denominator: string,
  scale: number,
): number {
  const top = sumFirstTruthy(records, METRIC_KEYS[numerator]);
  const bottom = sumFirstTruthy(records, METRIC_KEYS[denominator]);
  return bottom === 0 ? 0 : (top / bottom) * scale;
}

/** Per row, the first key whose number is non-zero (a 0 falls through), summed. */
function sumFirstTruthy(records: Array<AlertRecord>, keys: Array<string>) {
  let total = 0;
  for (const record of records) {
    let value = 0;
    for (const key of keys) {
      value = value || parseFloat(record.data?.[key] as string) || 0;
    }
    total += value;
  }
  return total;
}

/** Per row, the first key that parses as a number (0 included), summed. */
function sumFirstNumeric(records: Array<AlertRecord>, keys: Array<string>) {
  let total = 0;
  for (const record of records) {
    for (const key of keys) {
      const value = parseFloat(record.data?.[key] as string);
      if (!isNaN(value)) {
        total += value;
        break;
      }
    }
  }
  return total;
}
