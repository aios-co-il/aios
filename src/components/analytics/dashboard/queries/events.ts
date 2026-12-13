import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import type { DateRange } from "../../DateRangeFilter";
import { trackingConfigFor } from "./trackingConfig";

type SiteEvent = {
  event_name: string | null;
  event_category: string | null;
  event_value: number | null;
  event_data: Json;
};

/** Events counted by name, with their summed value, most frequent first. */
export function eventTotalsOf(events: Array<SiteEvent> | null) {
  const eventMap = new Map<
    string,
    { name: string; category: string; count: number; totalValue: number }
  >();
  events?.forEach((event) => {
    const key = event.event_name || "unknown";
    const existing = eventMap.get(key);
    const eventValue =
      event.event_value ||
      (event.event_data as Record<string, unknown>)?.value ||
      (event.event_data as Record<string, unknown>)?.revenue ||
      0;

    if (existing) {
      existing.count++;
      existing.totalValue += Number(eventValue) || 0;
    } else {
      eventMap.set(key, {
        name: key,
        category: event.event_category || "other",
        count: 1,
        totalValue: Number(eventValue) || 0,
      });
    }
  });

  return Array.from(eventMap.values()).sort((a, b) => b.count - a.count);
}

/** Site events of the tenant in the range, totalled by event name. */
export function useEventTotals(
  tenantId: string | null,
  clientId: string | undefined,
  dateRange: DateRange,
) {
  return useQuery({
    queryKey: [
      "analytics_events",
      tenantId,
      clientId,
      dateRange.start.toISOString(),
      dateRange.end.toISOString(),
    ],
    queryFn: async () => {
      let query = supabase
        .from("site_events")
        .select("event_name, event_category, event_value, event_data")
        .filter("tenant_id", "eq", tenantId)
        .gte("occurred_at", dateRange.start.toISOString())
        .lte("occurred_at", dateRange.end.toISOString());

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
      return eventTotalsOf(data);
    },
    enabled: !!tenantId,
  });
}

export type EventTotal = ReturnType<typeof eventTotalsOf>[number];
