import type { CoreReports } from "../reports/core-reports.ts";
import type { EventReports } from "../reports/event-reports.ts";
import type { GaReport } from "../reports/run-report.ts";
import type { GaTable } from "../table.ts";
import {
  eventAggregateRows,
  eventSourceData,
  eventTotalRows,
  monthlyOrganicRows,
} from "./event-rows.ts";
import {
  channelGroupRows,
  dailyRows,
  dailySourceRows,
  topPageRows,
  trafficSourceRows,
} from "./traffic-rows.ts";

/** The `data` of one GA record: a report_type and that report's columns. */
export type RecordData = Record<string, string | number | null>;

/** One crm_records row of a GA table. */
export type AnalyticsRecord = {
  table_id: string;
  tenant_id: string;
  agency_id: string | null;
  data: RecordData;
};

/** Every report the sync ran. */
export type SyncReports = CoreReports &
  EventReports & { monthlyOrganic: GaReport };

/** The table's records for all reports, in the order they are inserted. */
export function analyticsRecords(
  table: GaTable,
  reports: SyncReports,
): Array<AnalyticsRecord> {
  const data = [
    ...trafficSourceRows(reports.traffic),
    ...dailyRows(reports.daily),
    ...dailySourceRows(reports.dailySource),
    ...topPageRows(reports.pages),
    ...channelGroupRows(reports.channelGroup),
    ...eventTotalRows(reports.events),
    ...eventAggregateRows(reports.aggregateEvents),
    ...eventSourceData(reports.eventSources),
    ...monthlyOrganicRows(reports.monthlyOrganic),
  ];
  return data.map((row) => ({
    table_id: table.id,
    tenant_id: table.tenantId,
    agency_id: table.agencyId,
    data: row,
  }));
}
