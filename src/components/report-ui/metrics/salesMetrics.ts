import {
  Banknote,
  Receipt,
  ShoppingBag,
  ShoppingCart,
  TrendingUp,
} from "lucide-react";
import {
  costPerPurchase,
  purchaseValueUnreported,
} from "@/lib/dashboardCombinedFigures";
import type {
  ReportMetric,
  ReportMetricKey,
  ReportMoneyKind,
} from "./reportMetricTypes";
import {
  analyticsCarts,
  PLATFORMS_SOURCE,
  roasOf,
  salesOf,
  salesSource,
} from "./salesFigures";
import {
  SALES_SCOPES,
  STORE_SALES_METRICS,
  type StoreSalesKey,
} from "./storeSalesMetrics";
import type { ReportFigures } from "./reportFigures";

type SalesKey =
  | "purchases"
  | "costPerPurchase"
  | "revenue"
  | "roas"
  | "addToCart"
  | StoreSalesKey;

/** Sales: the store's figures where the dashboard has one, else the campaigns'. */
export const SALES_METRICS: Record<SalesKey, ReportMetric> = {
  revenue: {
    key: "revenue",
    label: "הכנסות",
    icon: Banknote,
    format: "currency",
    goodWhen: "up",
    scopes: SALES_SCOPES,
    // Purchases without a value (a free course) are no revenue of 0.
    compute: (f) =>
      purchaseValueUnreported(salesOf(f)) ? null : salesOf(f).revenue,
    whyEmpty: () => "הרכישות ללא ערך",
    source: salesSource,
    money: (f) => (f.store ? "site" : "ads"),
  },
  roas: {
    key: "roas",
    label: "ROAS",
    icon: TrendingUp,
    format: "ratio",
    goodWhen: "up",
    scopes: SALES_SCOPES,
    compute: roasOf,
    whyEmpty: (f) =>
      purchaseValueUnreported(salesOf(f))
        ? "הרכישות ללא ערך · נמדד בעלות לרכישה"
        : "אין הוצאה בתקופה",
    source: (f) => (f.store ? `${f.store.source} מול ההוצאה` : null),
    money: spendAgainstSales,
  },
  purchases: {
    key: "purchases",
    label: "רכישות",
    icon: ShoppingBag,
    format: "number",
    goodWhen: "up",
    scopes: SALES_SCOPES,
    compute: (f) => salesOf(f).purchases,
    source: salesSource,
  },
  costPerPurchase: {
    key: "costPerPurchase",
    label: "עלות לרכישה",
    icon: Receipt,
    format: "currency",
    goodWhen: "down",
    scopes: SALES_SCOPES,
    compute: (f) => costPerPurchase(salesOf(f)),
    whyEmpty: () => "אין רכישות בתקופה",
    source: salesSource,
    money: spendAgainstSales,
  },
  addToCart: {
    key: "addToCart",
    label: "הוספה לעגלה (ATC)",
    icon: ShoppingCart,
    format: "number",
    goodWhen: "up",
    scopes: SALES_SCOPES,
    compute: (f) => (analyticsCarts(f) ? analyticsCarts(f) : f.addToCart),
    available: (f) => analyticsCarts(f) > 0 || f.addToCartTracked,
    source: (f) => (analyticsCarts(f) ? "Analytics" : PLATFORMS_SOURCE),
  },
  ...STORE_SALES_METRICS,
} satisfies Partial<Record<ReportMetricKey, ReportMetric>>;

/** Spend over the store's sales, or over the campaigns' own without a store. */
function spendAgainstSales(f: ReportFigures): ReportMoneyKind {
  return f.store ? "spendVsSite" : "ads";
}
