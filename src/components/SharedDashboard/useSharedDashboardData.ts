import { useEffect, useState } from "react";
import {
  keepPreviousData,
  queryOptions,
  skipToken,
  useQuery,
} from "@tanstack/react-query";
import { RangeRefusedError, shareResponseError } from "@/lib/rangeRefusedError";
import { attachTableSettings } from "./attachTableSettings";
import {
  customDaysOf,
  isWindowReady,
  type SharedDashboardWindow,
  windowQuery,
} from "./sharedDashboardWindow";

type SharedDashboardAnswer = Awaited<ReturnType<typeof fetchSharedDashboard>>;

/**
 * The share link's dashboard for the picked window, read from
 * public-dashboard. A custom range is read once both of its days are picked;
 * until then the last window's answer stays on screen, marked as placeholder.
 * When the endpoint refuses the window, `rangeRefused` is set and `data` is
 * the last window it served, so the page keeps its header and date controls.
 */
export function useSharedDashboardData(
  shareToken: string | undefined,
  dates: SharedDashboardWindow,
) {
  const query = useDashboardQuery(shareToken, dates);
  const [lastAnswer, setLastAnswer] = useState<SharedDashboardAnswer>();
  useEffect(() => {
    if (query.data && !query.isPlaceholderData) {
      setLastAnswer(query.data);
    }
  }, [query.data, query.isPlaceholderData]);
  const rangeRefused = query.error instanceof RangeRefusedError;
  return {
    data: rangeRefused ? lastAnswer : query.data,
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    isPlaceholderData: query.isPlaceholderData,
    error: query.error,
    rangeRefused,
  };
}

/** The public-dashboard read for one window. */
function useDashboardQuery(
  shareToken: string | undefined,
  dates: SharedDashboardWindow,
) {
  return useQuery({
    ...sharedDashboardQueryOptions(shareToken, dates),
    // The header stays up while a custom range is being picked.
    placeholderData: keepPreviousData,
  });
}

/**
 * The public-dashboard query for one window. `levels: "meta"` reads only the
 * Meta tables' rows at every level, which the ad set and ad tabs list and the
 * dashboard's own read leaves out; `enabled` false holds it back.
 */
export function sharedDashboardQueryOptions(
  shareToken: string | undefined,
  dates: SharedDashboardWindow,
  { levels, enabled = true }: { levels?: "meta"; enabled?: boolean } = {},
) {
  const { customFrom, customTo } = customDaysOf(dates);
  // A preset keeps its own key; a custom range adds its days.
  const windowKey =
    dates.dateFilter === "custom"
      ? ["custom", customFrom, customTo]
      : [dates.dateFilter];
  return queryOptions({
    queryKey: [
      "shared-dashboard",
      shareToken,
      ...windowKey,
      ...(levels ? [`levels-${levels}`] : []),
    ],
    queryFn:
      enabled && shareToken && isWindowReady(dates)
        ? () => fetchSharedDashboard(shareToken, dates, levels)
        : skipToken,
    retry: false,
    // Keep a warm cache so reopening / date flips don't flash a blank screen.
    staleTime: 60_000,
    gcTime: 5 * 60_000,
  });
}

/**
 * The public-dashboard answer for one window, with each table's settings.
 * With `levels: "meta"` the answer holds only `tables` and the Meta records.
 */
async function fetchSharedDashboard(
  shareToken: string,
  dates: SharedDashboardWindow,
  levels?: "meta",
) {
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
  const apiKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (!supabaseUrl || !apiKey) {
    throw new Error(
      "חסרה הגדרת Supabase בסביבת הפיתוח (VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY)",
    );
  }
  const params = new URLSearchParams({
    token: shareToken,
    ...windowQuery(dates),
    ...(levels ? { levels } : {}),
  });
  // A GET with query parameters; the function reads no body, so
  // supabase.functions.invoke would add nothing here.
  const res = await fetch(
    `${supabaseUrl}/functions/v1/public-dashboard?${params.toString()}`,
    {
      method: "GET",
      headers: { apikey: apiKey, Authorization: `Bearer ${apiKey}` },
    },
  );
  if (!res.ok) {
    throw await shareResponseError(res, "public-dashboard");
  }
  return attachTableSettings(await res.json());
}
