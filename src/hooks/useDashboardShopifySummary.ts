import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  fetchShopifyDashboardSummary,
  getShopifyDashboardDateRangeIso,
} from "@/lib/shopifyDashboardQueries";

/** Whether the dashboard client has an active Shopify store. */
export function useHasShopify(clientId: string | null | undefined) {
  return useQuery({
    queryKey: ["has-shopify", clientId],
    queryFn: async () => {
      if (!clientId) {
        return false;
      }
      const { count, error } = await supabase
        .from("shopify_stores" as any)
        .select("id", { count: "exact", head: true })
        .eq("client_id", clientId)
        .eq("is_active", true)
        .limit(1);
      if (error) {
        console.error("[useHasShopify] query failed:", error);
        return false;
      }
      return (count || 0) > 0;
    },
    enabled: !!clientId,
  });
}

/** Revenue and order totals for dashboard cards (mirrors Woo summary query). */
export function useDashboardShopifySummary(input: {
  clientId: string | null | undefined;
  enabled: boolean;
  dateFilter: string;
  customFromStr: string | null;
  customToStr: string | null;
  customFrom?: Date | string | null;
  customTo?: Date | string | null;
}) {
  const range = useMemo(
    () =>
      getShopifyDashboardDateRangeIso(input.dateFilter, {
        customFrom: input.customFrom,
        customTo: input.customTo,
      }),
    [input.dateFilter, input.customFrom, input.customTo],
  );

  return useQuery({
    queryKey: [
      "shopify-summary-for-totals",
      input.clientId,
      input.dateFilter,
      input.customFromStr,
      input.customToStr,
      range.start,
      range.end,
    ],
    queryFn: async () => {
      if (!input.clientId) {
        return { revenue: 0, orders: 0 };
      }
      return fetchShopifyDashboardSummary(input.clientId, {
        start: range.start,
        end: range.end,
      });
    },
    enabled: !!input.clientId && input.enabled,
  });
}
