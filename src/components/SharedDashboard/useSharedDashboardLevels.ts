import { skipToken, useQuery } from "@tanstack/react-query";
import {
  customDaysOf,
  isWindowReady,
  type SharedDashboardWindow,
} from "./sharedDashboardWindow";
import { fetchSharedDashboard } from "./useSharedDashboardData";

/**
 * The share link's rows at every level for the picked window, read only while
 * `enabled` (the Facebook ad set or ad tab is open): the link's own read
 * leaves Meta's ad set and ad rows out, as the dashboard's sums do.
 */
export function useSharedDashboardLevels(
  shareToken: string | undefined,
  dates: SharedDashboardWindow,
  enabled: boolean,
) {
  const { customFrom, customTo } = customDaysOf(dates);
  return useQuery({
    queryKey: [
      "shared-dashboard",
      shareToken,
      dates.dateFilter,
      customFrom,
      customTo,
      "all-levels",
    ],
    queryFn:
      enabled && shareToken && isWindowReady(dates)
        ? () => fetchSharedDashboard(shareToken, dates, "all")
        : skipToken,
    retry: false,
    staleTime: 60_000,
  });
}
