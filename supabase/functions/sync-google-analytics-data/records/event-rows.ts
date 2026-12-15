import { eventSourceRows } from "../event-sources.ts";
import type { GaReport } from "../reports/run-report.ts";
import type { RecordData } from "./analytics-records.ts";

/** The GA columns an event row leaves empty. */
const EMPTY_TRAFFIC_COLUMNS = {
  page_path: null,
  sessions: null,
  users: null,
  new_users: null,
  pageviews: null,
  bounce_rate: null,
  avg_session_duration: null,
  conversions: null,
  add_to_cart: null,
  purchases: null,
  purchase_value: null,
};

/** Event totals by day; the count is the larger of eventCount and keyEvents. */
export function eventTotalRows(report: GaReport): Array<RecordData> {
  return (report.rows ?? []).map((row) => {
    const rawDate = row.dimensionValues[0].value;
    const eventCount = parseInt(row.metricValues[0].value) || 0;
    const keyEvents = parseInt(row.metricValues[1]?.value) || 0;
    return {
      report_type: "event_total",
      event_name: row.dimensionValues[1].value,
      channel_group: null,
      event_count: Math.max(eventCount, keyEvents),
      key_events: keyEvents,
      source_medium: null,
      date: rawDate
        ? `${rawDate.slice(0, 4)}-${rawDate.slice(4, 6)}-${rawDate.slice(6, 8)}`
        : null,
      ...EMPTY_TRAFFIC_COLUMNS,
    };
  });
}

/** Event totals for the whole range, accurate without GA's date thresholding. */
export function eventAggregateRows(report: GaReport): Array<RecordData> {
  return (report.rows ?? []).map((row) => {
    const eventCount = parseInt(row.metricValues[0].value) || 0;
    const keyEvents = parseInt(row.metricValues[1]?.value) || 0;
    return {
      report_type: "event_aggregate",
      event_name: row.dimensionValues[0].value,
      channel_group: null,
      event_count: Math.max(eventCount, keyEvents),
      key_events: keyEvents,
      source_medium: null,
      date: null,
      ...EMPTY_TRAFFIC_COLUMNS,
    };
  });
}

/** Events by source / medium; the other GA columns stay empty, as on event rows. */
export function eventSourceData(report: GaReport): Array<RecordData> {
  return eventSourceRows(report.rows).map((data) => ({
    ...data,
    channel_group: null,
    ...EMPTY_TRAFFIC_COLUMNS,
  }));
}

/** Organic-search sessions and users by month, dated the 1st. */
export function monthlyOrganicRows(report: GaReport): Array<RecordData> {
  return (report.rows ?? []).map((row) => {
    const yearMonth = row.dimensionValues[0].value; // YYYYMM
    const formattedMonth = `${yearMonth.substring(0, 4)}-${yearMonth.substring(4, 6)}`;
    return {
      report_type: "monthly_organic",
      month: formattedMonth,
      sessions: parseInt(row.metricValues[0].value) || 0,
      users: parseInt(row.metricValues[1].value) || 0,
      channel_group: "Organic Search",
      source_medium: null,
      date: `${formattedMonth}-01`,
      page_path: null,
      event_name: null,
      event_count: null,
      key_events: null,
      new_users: null,
      pageviews: null,
      bounce_rate: null,
      avg_session_duration: null,
      conversions: null,
      add_to_cart: null,
      purchases: null,
      purchase_value: null,
    };
  });
}
