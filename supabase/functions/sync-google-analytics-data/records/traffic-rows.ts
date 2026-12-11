import type { GaReportRow } from "../event-sources.ts";
import type { GaReport } from "../reports/run-report.ts";
import type { RecordData } from "./analytics-records.ts";

/** A GA YYYYMMDD date as YYYY-MM-DD. */
function gaDate(date: string): string {
  return `${date.substring(0, 4)}-${date.substring(4, 6)}-${date.substring(6, 8)}`;
}

/** The source-metric columns traffic and daily-source rows share. */
function sourceMetrics(row: GaReportRow): RecordData {
  return {
    sessions: parseInt(row.metricValues[0].value) || 0,
    users: parseInt(row.metricValues[1].value) || 0,
    new_users: parseInt(row.metricValues[2].value) || 0,
    pageviews: parseInt(row.metricValues[3].value) || 0,
    bounce_rate: (parseFloat(row.metricValues[4].value) * 100).toFixed(1),
    avg_session_duration: parseFloat(row.metricValues[5].value).toFixed(1),
    add_to_cart: parseInt(row.metricValues[6]?.value) || 0,
    purchases: parseInt(row.metricValues[7]?.value) || 0,
    purchase_value: parseFloat(row.metricValues[8]?.value) || 0,
    total_revenue: parseFloat(row.metricValues[9]?.value) || 0,
    conversions: parseInt(row.metricValues[7]?.value) || 0,
  };
}

/** Traffic by source / medium. */
export function trafficSourceRows(report: GaReport): Array<RecordData> {
  return (report.rows ?? []).map((row) => ({
    report_type: "traffic_source",
    source_medium: row.dimensionValues[0].value,
    date: null,
    page_path: null,
    ...sourceMetrics(row),
  }));
}

/** Daily totals. */
export function dailyRows(report: GaReport): Array<RecordData> {
  return (report.rows ?? []).map((row) => ({
    report_type: "daily",
    source_medium: null,
    date: gaDate(row.dimensionValues[0].value),
    page_path: null,
    sessions: parseInt(row.metricValues[0].value) || 0,
    users: parseInt(row.metricValues[1].value) || 0,
    new_users: null,
    pageviews: parseInt(row.metricValues[2].value) || 0,
    bounce_rate: null,
    avg_session_duration: null,
    conversions: parseInt(row.metricValues[3].value) || 0,
    add_to_cart: parseInt(row.metricValues[4]?.value) || 0,
    purchases: parseInt(row.metricValues[5]?.value) || 0,
    purchase_value: parseFloat(row.metricValues[6]?.value) || 0,
    total_revenue: parseFloat(row.metricValues[7]?.value) || 0,
  }));
}

/** Daily totals by source / medium. */
export function dailySourceRows(report: GaReport): Array<RecordData> {
  return (report.rows ?? []).map((row) => ({
    report_type: "daily_source",
    source_medium: row.dimensionValues[1]?.value ?? "Unknown",
    date: gaDate(row.dimensionValues[0].value),
    page_path: null,
    ...sourceMetrics(row),
  }));
}

/** The most viewed pages. */
export function topPageRows(report: GaReport): Array<RecordData> {
  return (report.rows ?? []).map((row) => ({
    report_type: "top_pages",
    source_medium: null,
    date: null,
    page_path: row.dimensionValues[0].value,
    sessions: parseInt(row.metricValues[1].value) || 0,
    users: null,
    new_users: null,
    pageviews: parseInt(row.metricValues[0].value) || 0,
    bounce_rate: null,
    avg_session_duration: parseFloat(row.metricValues[2].value).toFixed(1),
    conversions: null,
    add_to_cart: null,
    purchases: null,
    purchase_value: null,
  }));
}

/** Traffic acquisition by channel group, per day so dashboards can filter dates. */
export function channelGroupRows(report: GaReport): Array<RecordData> {
  return (report.rows ?? []).map((row) => {
    const keyEventsCount = parseFloat(row.metricValues[8]?.value) || 0;
    return {
      report_type: "channel_group",
      channel_group: row.dimensionValues[1].value,
      source_medium: null,
      date: gaDate(row.dimensionValues[0].value),
      page_path: null,
      sessions: parseInt(row.metricValues[0].value) || 0,
      engaged_sessions: parseInt(row.metricValues[1].value) || 0,
      engagement_rate: (parseFloat(row.metricValues[2].value) * 100).toFixed(1),
      avg_session_duration: parseFloat(row.metricValues[3].value).toFixed(1),
      events_per_session: parseFloat(row.metricValues[4].value).toFixed(2),
      users: parseInt(row.metricValues[5].value) || 0,
      purchases: parseInt(row.metricValues[6]?.value) || 0,
      purchase_value: parseFloat(row.metricValues[7]?.value) || 0,
      key_events: keyEventsCount,
      conversions: keyEventsCount,
      total_revenue: parseFloat(row.metricValues[9]?.value) || 0,
      new_users: null,
      pageviews: null,
      bounce_rate: null,
      add_to_cart: null,
    };
  });
}
