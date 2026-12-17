import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  fetchWooDashboardSummary,
  getWooDashboardDateRangeIso,
} from "@/lib/wooDashboardQueries";
import {
  fetchShopifyDashboardSummary,
  getShopifyDashboardDateRangeIso,
} from "@/lib/shopifyDashboardQueries";

type DateOpts = {
  dateFilter: string;
  customFrom?: Date | string | null;
  customTo?: Date | string | null;
  customFromStr?: string | null;
  customToStr?: string | null;
};

export function useClientStoreDashboardSummaries(
  clientId: string | null | undefined,
  dates: DateOpts,
) {
  const { data: hasWooCommerce = false } = useQuery({
    queryKey: ["has-woocommerce", clientId],
    queryFn: async () => {
      if (!clientId) {
        return false;
      }
      const { count, error } = await supabase
        .from("social_media_wordpress_sites" as any)
        .select("id", { count: "exact", head: true })
        .eq("client_id", clientId)
        .eq("woocommerce_enabled", true)
        .eq("is_active", true)
        .limit(1);
      if (error) {
        console.error(
          "[useClientStoreDashboardSummaries] woo check failed:",
          error,
        );
        return false;
      }
      return (count || 0) > 0;
    },
    enabled: !!clientId,
  });

  const { data: hasShopify = false } = useQuery({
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
        console.error(
          "[useClientStoreDashboardSummaries] shopify check failed:",
          error,
        );
        return false;
      }
      return (count || 0) > 0;
    },
    enabled: !!clientId,
  });

  const wooDateRange = useMemo(
    () =>
      getWooDashboardDateRangeIso(dates.dateFilter, {
        customFrom: dates.customFrom,
        customTo: dates.customTo,
      }),
    [dates.dateFilter, dates.customFrom, dates.customTo],
  );

  const shopifyDateRange = useMemo(
    () =>
      getShopifyDashboardDateRangeIso(dates.dateFilter, {
        customFrom: dates.customFrom,
        customTo: dates.customTo,
      }),
    [dates.dateFilter, dates.customFrom, dates.customTo],
  );

  const emptyWoo = {
    revenue: 0,
    orders: 0,
    googlePaid: {
      paidOrders: 0,
      paidRevenue: 0,
      organicOrders: 0,
      organicRevenue: 0,
    },
  };

  const { data: wooSummary = emptyWoo } = useQuery({
    queryKey: [
      "woo-summary-for-totals",
      clientId,
      dates.dateFilter,
      dates.customFromStr,
      dates.customToStr,
      wooDateRange.start,
      wooDateRange.end,
    ],
    queryFn: async () => {
      if (!clientId) {
        return emptyWoo;
      }
      return fetchWooDashboardSummary(clientId, {
        start: wooDateRange.start,
        end: wooDateRange.end,
      });
    },
    enabled: !!clientId && hasWooCommerce,
  });

  const { data: shopifySummary = { revenue: 0, orders: 0 } } = useQuery({
    queryKey: [
      "shopify-summary-for-totals",
      clientId,
      dates.dateFilter,
      dates.customFromStr,
      dates.customToStr,
      shopifyDateRange.start,
      shopifyDateRange.end,
    ],
    queryFn: async () => {
      if (!clientId) {
        return { revenue: 0, orders: 0 };
      }
      const full = await fetchShopifyDashboardSummary(clientId, {
        start: shopifyDateRange.start,
        end: shopifyDateRange.end,
      });
      return { revenue: full.revenue, orders: full.orders };
    },
    enabled: !!clientId && hasShopify,
  });

  return { hasWooCommerce, hasShopify, wooSummary, shopifySummary };
}
