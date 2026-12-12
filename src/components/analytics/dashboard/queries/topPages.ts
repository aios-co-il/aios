import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { DateRange } from "../../DateRangeFilter";
import { trackingConfigFor } from "./trackingConfig";

type PageView = { page_path: string | null; page_title: string | null };

/** The ten most viewed pages, by path, with the first title seen for each. */
export function topPagesOf(views: Array<PageView> | null) {
  const pageMap = new Map<
    string,
    { path: string; title: string; views: number }
  >();
  views?.forEach((pv) => {
    const key = pv.page_path || "/";
    const existing = pageMap.get(key);
    if (existing) {
      existing.views++;
    } else {
      pageMap.set(key, {
        path: key,
        title: pv.page_title || key,
        views: 1,
      });
    }
  });

  return Array.from(pageMap.values())
    .sort((a, b) => b.views - a.views)
    .slice(0, 10);
}

/** Most viewed pages of the tenant in the range. */
export function useTopPages(
  tenantId: string | null,
  clientId: string | undefined,
  dateRange: DateRange,
) {
  return useQuery({
    queryKey: [
      "analytics_top_pages",
      tenantId,
      clientId,
      dateRange.start.toISOString(),
      dateRange.end.toISOString(),
    ],
    queryFn: async () => {
      let query = supabase
        .from("site_pageviews")
        .select("page_path, page_title")
        .filter("tenant_id", "eq", tenantId)
        .gte("viewed_at", dateRange.start.toISOString())
        .lte("viewed_at", dateRange.end.toISOString());

      if (clientId) {
        const config = await trackingConfigFor(clientId);
        if (config) {
          query = query.eq("tracking_config_id", config.id);
        }
      }

      const { data, error } = await query.limit(1000);
      if (error) {
        throw error;
      }
      return topPagesOf(data);
    },
    enabled: !!tenantId,
  });
}
