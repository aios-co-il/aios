import { useMemo } from "react";
import { useDashboardShopifyDash } from "@/hooks/useDashboardShopifyDash";
import {
  dashboardReportInput,
  type DashboardReportRecord,
  type DashboardReportTable,
} from "./dashboardReportInput";

type ShopifyRange = Parameters<typeof useDashboardShopifyDash>[0];

export function useDashboardReportCurrent(
  input: {
    records: ReadonlyArray<DashboardReportRecord>;
    tables: ReadonlyArray<DashboardReportTable>;
    hasWooCommerce: boolean;
    wooSummary: { revenue: number; orders: number };
  } & ShopifyRange,
) {
  const { channel: shopifyChannel } = useDashboardShopifyDash(input);
  const reportCurrent = useMemo(
    () =>
      dashboardReportInput({
        records: input.records,
        tables: input.tables,
        woo: input.hasWooCommerce
          ? {
              revenue: input.wooSummary.revenue,
              orders: input.wooSummary.orders,
            }
          : null,
        shopify: shopifyChannel,
      }),
    [
      input.records,
      input.tables,
      input.hasWooCommerce,
      input.wooSummary,
      shopifyChannel,
    ],
  );
  return { reportCurrent, shopifyChannel };
}
