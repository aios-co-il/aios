import { useMemo } from "react";
import { getDashboardDateRange } from "@/lib/dashboardDateFilters";
import type { ReportPeriodInput } from "../data/buildReportPeriod";
import {
  dashboardRecordTables,
  dashboardReportInput,
  type DashboardReportRecord,
  type DashboardReportTable,
} from "./dashboardReportInput";
import { previousPeriodOf } from "./previousPeriod";
import { usePreviousRecords } from "./previous/usePreviousRecords";
import { usePreviousWoo } from "./previous/usePreviousWoo";

interface UsePreviousReportPeriodOptions {
  tables: ReadonlyArray<DashboardReportTable>;
  dateFilter: string;
  customFrom: string;
  customTo: string;
  clientId: string | null | undefined;
  hasWooCommerce: boolean;
  /** False until the current period can load, e.g. a half-picked custom range. */
  enabled: boolean;
}

/**
 * The period of equal length before the dashboard's range, loaded the way the
 * current one is (crm-records per table, WooCommerce summary), so the report
 * can show each figure's change. Null while it loads or when the filter has
 * no previous period.
 */
export function usePreviousReportPeriod({
  tables,
  dateFilter,
  customFrom,
  customTo,
  clientId,
  hasWooCommerce,
  enabled,
}: UsePreviousReportPeriodOptions): ReportPeriodInput | null {
  const previous = enabled
    ? previousPeriodOf(
        getDashboardDateRange(dateFilter, new Date(), customFrom, customTo),
      )
    : null;
  const recordTables = dashboardRecordTables(tables);
  const records = usePreviousRecords(recordTables, previous);
  const woo = usePreviousWoo(hasWooCommerce ? clientId : null, previous);
  const wooReady = !hasWooCommerce || woo !== undefined;
  // Memoized so the report builds the previous period once per load.
  return useMemo(
    () =>
      records && wooReady
        ? dashboardReportInput({
            records,
            tables,
            woo: woo ? { revenue: woo.revenue, orders: woo.orders } : null,
          })
        : null,
    [records, tables, woo, wooReady],
  );
}

/**
 * The dashboard's record rows in the period before its range, for the
 * platform tabs' comparison columns. Undefined while they load or when the
 * filter has no previous period.
 */
export function usePreviousDashboardRecords({
  tables,
  dateFilter,
  customFrom,
  customTo,
  enabled,
}: Omit<UsePreviousReportPeriodOptions, "clientId" | "hasWooCommerce">):
  Array<DashboardReportRecord> | undefined {
  const previous = enabled
    ? previousPeriodOf(
        getDashboardDateRange(dateFilter, new Date(), customFrom, customTo),
      )
    : null;
  return usePreviousRecords(dashboardRecordTables(tables), previous);
}
