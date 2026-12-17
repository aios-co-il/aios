import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Store } from "lucide-react";
import { WooReportBody } from "@/components/WooReport/WooReportBody";
import type { WooReportOrder } from "@/components/WooReport/wooReportTypes";
import {
  wooReportDays,
  wooReportSummary,
  wooTopProducts,
} from "@/components/WooReport/wooReportFigures";
import {
  fetchShopifyOrdersInRange,
  getShopifyDashboardDateRangeIso,
} from "@/lib/shopifyDashboardQueries";
import {
  filterShopifyOrdersForRevenue,
  type ShopifyOrderRevenueRow,
} from "@/lib/shopifyOrderRevenue";

interface Props {
  clientId: string;
  tenantId: string;
  dateFilter: string;
  customFrom?: string;
  customTo?: string;
}

function formatCurrency(n: number) {
  return new Intl.NumberFormat("he-IL", {
    style: "currency",
    currency: "ILS",
    maximumFractionDigits: 0,
  }).format(n);
}

function formatNumber(n: number) {
  return new Intl.NumberFormat("he-IL").format(n);
}

export function ShopifyDashboard({
  clientId,
  tenantId: _tenantId,
  dateFilter,
  customFrom,
  customTo,
}: Props) {
  const { data: stores = [] } = useQuery({
    queryKey: ["shopify-stores-for-client", clientId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("shopify_stores" as any)
        .select("id, store_name, shop_domain, last_sync_at")
        .eq("client_id", clientId)
        .eq("is_active", true);
      if (error) {
        throw error;
      }
      return data as Array<any>;
    },
    enabled: !!clientId,
  });

  const storeIds = stores.map((s: any) => s.id);
  const dateRange = getShopifyDashboardDateRangeIso(dateFilter, {
    customFrom,
    customTo,
  });

  const { data: orders = [], isLoading } = useQuery({
    queryKey: [
      "shopify-orders",
      storeIds.join(","),
      dateFilter,
      customFrom,
      customTo,
      dateRange.start,
      dateRange.end,
    ],
    queryFn: async () => {
      if (storeIds.length === 0) {
        return [];
      }
      return fetchShopifyOrdersInRange(
        storeIds,
        dateRange,
        "id, total, status, financial_status, date_created, date_completed, date_paid, customer_email, customer_first_name, customer_last_name, line_items, order_number, currency, attribution",
      );
    },
    enabled: storeIds.length > 0,
  });

  const reportOrders = useMemo((): Array<WooReportOrder> => {
    return orders.map((order) => {
      const row = order as ShopifyOrderRevenueRow & {
        order_number?: string | number | null;
        customer_email?: string | null;
        customer_first_name?: string | null;
        customer_last_name?: string | null;
        attribution?: WooReportOrder["attribution"];
      };
      return {
        id: row.id ?? String(row.order_number ?? "—"),
        order_number: row.order_number,
        date_created: row.date_created ?? "",
        status: row.status ?? row.financial_status ?? "",
        total: row.total ?? null,
        customer_email: row.customer_email,
        customer_first_name: row.customer_first_name,
        customer_last_name: row.customer_last_name,
        attribution: row.attribution,
      };
    });
  }, [orders]);

  const figures = useMemo(() => {
    const valid = filterShopifyOrdersForRevenue(orders, dateRange);
    return {
      summary: wooReportSummary(valid, orders),
      days: wooReportDays(valid),
      topProducts: wooTopProducts(valid),
    };
  }, [orders, dateRange]);

  if (stores.length === 0) {
    return (
      <Card className="rounded-2xl p-12 text-center shadow-elevation-1">
        <Store className="h-12 w-12 text-muted-foreground mx-auto mb-4 opacity-40" />
        <h3 className="text-lg font-semibold mb-2">
          אין חנות Shopify משויכת ללקוח
        </h3>
        <p className="text-muted-foreground">חבר חנות דרך הגדרות Shopify</p>
      </Card>
    );
  }

  if (isLoading) {
    return (
      <div className="grid gap-4 md:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-32" />
        ))}
      </div>
    );
  }

  return (
    <WooReportBody
      summary={figures.summary}
      days={figures.days}
      topProducts={figures.topProducts}
      orders={reportOrders}
      formatCurrency={formatCurrency}
      formatNumber={formatNumber}
    />
  );
}
