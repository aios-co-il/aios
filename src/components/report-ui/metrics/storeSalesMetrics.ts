import { Banknote, BarChart3, Store } from "lucide-react";
import { purchaseValueUnreported } from "@/lib/dashboardCombinedFigures";
import type { ReportMetric } from "./reportMetricTypes";
import { isShopify, isSyncedStore, isWoo } from "./salesFigures";

/** The scopes whose blocks offer the sales metrics. */
export const SALES_SCOPES = ["all", "ecommerce"] as const;

/** The store comparison metrics' keys. */
export type StoreSalesKey =
  | "wooRevenue"
  | "wooOrders"
  | "shopifyRevenue"
  | "shopifyOrders"
  | "gaRevenue"
  | "adsRevenue";

/**
 * Sales as each source reports them, beside the store's: WooCommerce's own,
 * Analytics' and the ad platforms'.
 */
export const STORE_SALES_METRICS: Record<StoreSalesKey, ReportMetric> = {
  wooRevenue: {
    key: "wooRevenue",
    label: "הכנסות WooCommerce",
    icon: Store,
    format: "currency",
    goodWhen: "up",
    scopes: SALES_SCOPES,
    compute: (f) => (isWoo(f) ? (f.store?.revenue ?? null) : null),
    available: isWoo,
  },
  wooOrders: {
    key: "wooOrders",
    label: "הזמנות WooCommerce",
    icon: Store,
    format: "number",
    goodWhen: "up",
    scopes: SALES_SCOPES,
    compute: (f) => (isWoo(f) ? (f.store?.purchases ?? null) : null),
    available: isWoo,
  },
  shopifyRevenue: {
    key: "shopifyRevenue",
    label: "הכנסות Shopify",
    icon: Store,
    format: "currency",
    goodWhen: "up",
    scopes: SALES_SCOPES,
    compute: (f) => (isShopify(f) ? (f.store?.revenue ?? null) : null),
    available: isShopify,
  },
  shopifyOrders: {
    key: "shopifyOrders",
    label: "הזמנות Shopify",
    icon: Store,
    format: "number",
    goodWhen: "up",
    scopes: SALES_SCOPES,
    compute: (f) => (isShopify(f) ? (f.store?.purchases ?? null) : null),
    available: isShopify,
  },
  gaRevenue: {
    key: "gaRevenue",
    label: "הכנסות לפי Analytics",
    icon: BarChart3,
    format: "currency",
    goodWhen: "up",
    scopes: SALES_SCOPES,
    compute: (f) => f.analytics?.revenue ?? null,
    // Only beside WooCommerce: without it Analytics already is the revenue.
    available: (f) => isSyncedStore(f) && (f.analytics?.revenue ?? 0) > 0,
    source: () => "להשוואה · GA מדווח",
  },
  adsRevenue: {
    key: "adsRevenue",
    label: "הכנסות לפי הפלטפורמות",
    icon: Banknote,
    format: "currency",
    goodWhen: "up",
    scopes: SALES_SCOPES,
    compute: (f) => (purchaseValueUnreported(f) ? null : f.revenue),
    whyEmpty: () => "הפלטפורמות דיווחו רכישות ללא ערך",
    // Without a store the revenue already is the platforms' figure.
    available: (f) => f.store !== null,
    source: () => "ערך ההמרות שדיווחו Meta ו-Google",
    money: () => "ads",
  },
};
