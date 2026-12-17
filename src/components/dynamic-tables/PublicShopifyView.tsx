import { useMemo } from "react";
import { Card } from "@/components/ui/card";
import { Store } from "lucide-react";
import { WooReportBody } from "@/components/WooReport/WooReportBody";
import {
  wooReportDays,
  wooReportSummary,
  wooTopProducts,
} from "@/components/WooReport/wooReportFigures";
import { filterShopifyOrdersForRevenue } from "@/lib/shopifyOrderRevenue";

interface PublicShopifyViewProps {
  sites: Array<any>;
  orders: Array<any>;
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

export function PublicShopifyView({ sites, orders }: PublicShopifyViewProps) {
  const figures = useMemo(() => {
    const valid = filterShopifyOrdersForRevenue(orders, null);
    return {
      summary: wooReportSummary(valid, orders),
      days: wooReportDays(valid),
      topProducts: wooTopProducts(valid),
    };
  }, [orders]);

  if (!sites || sites.length === 0) {
    return (
      <Card className="rounded-2xl p-12 text-center shadow-elevation-1">
        <Store className="h-12 w-12 text-muted-foreground mx-auto mb-4 opacity-40" />
        <h3 className="text-lg font-semibold mb-2">
          אין חנות Shopify משויכת ללקוח
        </h3>
      </Card>
    );
  }

  return (
    <WooReportBody
      summary={figures.summary}
      days={figures.days}
      topProducts={figures.topProducts}
      orders={orders}
      formatCurrency={formatCurrency}
      formatNumber={formatNumber}
    />
  );
}
