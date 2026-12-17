import {
  useDashboardShopifySummary,
  useHasShopify,
} from "@/hooks/useDashboardShopifySummary";

type DashRange = {
  clientId: string | null | undefined;
  dateFilter: string;
  customFromStr: string | null;
  customToStr: string | null;
  customFrom?: Date | string | null;
  customTo?: Date | string | null;
};

/** Shopify flags + summary for DashboardView without growing that file. */
export function useDashboardShopifyDash(range: DashRange) {
  const { data: hasShopify = false } = useHasShopify(range.clientId);
  const { data: summary = { revenue: 0, orders: 0 } } =
    useDashboardShopifySummary({
      clientId: range.clientId,
      enabled: hasShopify,
      dateFilter: range.dateFilter,
      customFromStr: range.customFromStr,
      customToStr: range.customToStr,
      customFrom: range.customFrom,
      customTo: range.customTo,
    });
  const channel = hasShopify
    ? { revenue: summary.revenue, orders: summary.orders }
    : null;
  return { hasShopify, channel };
}
