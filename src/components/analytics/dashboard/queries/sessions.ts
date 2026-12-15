import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { DateRange } from "../../DateRangeFilter";
import { trackingConfigFor } from "./trackingConfig";

const SESSION_FIELDS = `
          id,
          started_at,
          duration_seconds,
          page_count,
          utm_source,
          utm_medium,
          utm_campaign,
          referrer,
          device_type,
          browser,
          is_bounce,
          landing_page
        `;

/** The tenant's sessions in the range, scoped to the client's site when set. */
export function useSessions(
  tenantId: string | null,
  clientId: string | undefined,
  dateRange: DateRange,
) {
  return useQuery({
    queryKey: [
      "analytics_sessions",
      tenantId,
      clientId,
      dateRange.start.toISOString(),
      dateRange.end.toISOString(),
    ],
    queryFn: async () => {
      let query = supabase
        .from("site_sessions")
        .select(SESSION_FIELDS)
        .filter("tenant_id", "eq", tenantId)
        .gte("started_at", dateRange.start.toISOString())
        .lte("started_at", dateRange.end.toISOString())
        .order("started_at", { ascending: false });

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
      return data || [];
    },
    enabled: !!tenantId,
  });
}

/** Sessions of the comparison range, for the summary badges. */
export function useComparisonSessions(
  tenantId: string | null,
  clientId: string | undefined,
  comparisonRange: DateRange | undefined,
) {
  return useQuery({
    queryKey: [
      "analytics_sessions_comparison",
      tenantId,
      clientId,
      comparisonRange?.start.toISOString(),
      comparisonRange?.end.toISOString(),
    ],
    queryFn: async () => {
      if (!comparisonRange) {
        return [];
      }

      let query = supabase
        .from("site_sessions")
        .select(`id, duration_seconds, page_count, is_bounce`)
        .filter("tenant_id", "eq", tenantId)
        .gte("started_at", comparisonRange.start.toISOString())
        .lte("started_at", comparisonRange.end.toISOString());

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
      return data || [];
    },
    enabled: !!tenantId && !!comparisonRange,
  });
}
