import {
  breakdownFromChannels,
  breakdownFromSources,
} from "./channelBreakdown";
import type { GaDateRange, GaDatePreset } from "./gaDatePreset";
import {
  dailyPoints,
  dayFigures,
  totalsFromDaily,
  totalsFromSources,
} from "./gaDaily";
import { recordsInRange, toNumber, type GaRecord } from "./gaRecord";
import { phoneCallEvents } from "./phoneCallEvents";
import { aggregateTrafficSources, type TrafficSource } from "./trafficSources";

/** What the dashboard reads from the records for the selected period. */
interface GaDashboardInput {
  records: Array<GaRecord>;
  currentRange: GaDateRange;
  previousRange: GaDateRange;
  showComparison: boolean;
  datePreset: GaDatePreset;
}

/**
 * Sources come from dated daily_source rows, else from daily rows that name
 * a source, else (for "all" only) from legacy traffic_source rows.
 */
function pickTrafficSources(
  { records, currentRange, datePreset }: GaDashboardInput,
  currentDaily: Array<GaRecord>,
): Array<TrafficSource> {
  const dailySource = recordsInRange(records, "daily_source", currentRange);
  if (dailySource.length > 0) {
    return aggregateTrafficSources(dailySource);
  }
  const legacyDaily = currentDaily.filter(
    (r) => r.data.source_medium || r.data.source || r.data.medium,
  );
  if (legacyDaily.length > 0) {
    return aggregateTrafficSources(legacyDaily);
  }
  if (datePreset !== "all") {
    return [];
  }
  return aggregateTrafficSources(
    records.filter(
      (r) =>
        r.data.report_type === "traffic_source" ||
        (!r.data.report_type &&
          (r.data.source_medium || r.data.source || r.data.medium)),
    ),
  );
}

/** One row of the top pages table. */
export interface GaTopPage {
  path: string;
  pageviews: number;
  sessions: number;
  avgDuration: number;
}

/** The ten most viewed pages. */
function topPages(records: Array<GaRecord>): Array<GaTopPage> {
  return records
    .filter((r) => r.data.report_type === "top_pages")
    .map((r) => ({
      path: r.data.page_path || "/",
      pageviews: toNumber(r.data.pageviews),
      sessions: toNumber(r.data.sessions),
      avgDuration: toNumber(r.data.avg_session_duration),
    }))
    .sort((a, b) => b.pageviews - a.pageviews)
    .slice(0, 10);
}

/**
 * Sources, daily trend, top pages, totals (and the previous period's while
 * comparing), the organic/paid breakdown and phone calls for the period.
 */
export function buildGaDashboardData(input: GaDashboardInput) {
  const { records, currentRange, previousRange, showComparison } = input;
  const currentDaily = recordsInRange(records, "daily", currentRange);
  const previousDaily = showComparison
    ? recordsInRange(records, "daily", previousRange)
    : [];
  const trafficSources = pickTrafficSources(input, currentDaily);
  const dailyData = dailyPoints(currentDaily);
  const prevDailyData = previousDaily.map(dayFigures);
  const totals =
    dailyData.length > 0
      ? totalsFromDaily(dailyData)
      : totalsFromSources(trafficSources);
  const prevTotals =
    showComparison && prevDailyData.length > 0
      ? totalsFromDaily(prevDailyData)
      : null;
  // channel_group rows match GA Traffic Acquisition exactly, so they win.
  const channelGroupRecords = recordsInRange(
    records,
    "channel_group",
    currentRange,
  );
  const trafficBreakdown =
    channelGroupRecords.length > 0
      ? breakdownFromChannels(channelGroupRecords)
      : breakdownFromSources(trafficSources);
  return {
    trafficSources,
    dailyData,
    topPages: topPages(records),
    totals,
    prevTotals,
    trafficBreakdown,
    phoneCallEvents: phoneCallEvents(
      recordsInRange(records, "event_total", currentRange, true),
    ),
  };
}
