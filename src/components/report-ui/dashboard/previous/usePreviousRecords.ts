import { skipToken, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { isAdsIntegrationType } from "@/lib/adsEntityLevel";
import { reportQueryOptions } from "@/lib/reportQueryOptions";
import { reportRecordsQuery } from "@/lib/reportRecords";
import type {
  DashboardReportRecord,
  DashboardReportTable,
} from "../dashboardReportInput";
import type { CalendarRange } from "../previousPeriod";

/** Each record table's rows in the previous period. */
export function usePreviousRecords(
  tables: Array<DashboardReportTable>,
  previous: CalendarRange | null,
): Array<DashboardReportRecord> | undefined {
  const queryClient = useQueryClient();
  const { data, isPlaceholderData } = useQuery({
    queryKey: [
      "crm-records-dashboard",
      tables.map((table) => table.id).join(","),
      "previous",
      previous?.startDate,
      previous?.endDate,
    ],
    queryFn:
      previous && tables.length > 0
        ? () =>
            fetchPeriodRecords(tables, previous, (query) =>
              queryClient.fetchQuery(query),
            )
        : skipToken,
    ...reportQueryOptions<Array<DashboardReportRecord>>(),
  });
  // The shared options keep the last range's rows while a new one loads;
  // those belong to another period, so they are never compared.
  return isPlaceholderData ? undefined : data;
}

/** Loads every table's rows in the range through the shared per-table cache. */
async function fetchPeriodRecords(
  tables: Array<DashboardReportTable>,
  range: CalendarRange,
  fetchQuery: (
    query: ReturnType<typeof reportRecordsQuery>,
  ) => Promise<Array<{ data: Record<string, unknown> }>>,
): Promise<Array<DashboardReportRecord>> {
  const perTable = await Promise.all(
    tables.map(async (table) => {
      // The previous period feeds buildReportPeriod and the platform tabs'
      // campaign tables only, which sum campaign rows: an ads table's ad set
      // and ad rows are skipped in the query.
      const rows = await fetchQuery(
        reportRecordsQuery(
          supabase,
          table.id,
          "custom",
          range.startDate,
          range.endDate,
          isAdsIntegrationType(table.integration_type) ? "campaign" : undefined,
        ),
      );
      return rows.map((row) => ({ _tableId: table.id, data: row.data }));
    }),
  );
  return perTable.flat();
}
