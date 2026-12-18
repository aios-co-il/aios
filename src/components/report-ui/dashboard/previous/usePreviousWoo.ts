import { skipToken, useQuery } from "@tanstack/react-query";
import {
  fetchWooDashboardSummary,
  getWooDashboardDateRangeIso,
  wooDashboardQueryKeys,
} from "@/lib/wooDashboardQueries";
import type { CalendarRange } from "../previousPeriod";

/** The store's sales in the previous period; undefined while loading. */
export function usePreviousWoo(
  clientId: string | null | undefined,
  previous: CalendarRange | null,
): { revenue: number; orders: number } | undefined {
  const { data } = useQuery({
    queryKey: [
      ...wooDashboardQueryKeys.wooSummaryPrefix,
      clientId,
      "previous",
      previous?.startDate,
      previous?.endDate,
    ],
    queryFn:
      clientId && previous
        ? () =>
            fetchWooDashboardSummary(
              clientId,
              getWooDashboardDateRangeIso("custom", {
                customFrom: previous.startDate,
                customTo: previous.endDate,
              }),
            )
        : skipToken,
  });
  return data;
}
