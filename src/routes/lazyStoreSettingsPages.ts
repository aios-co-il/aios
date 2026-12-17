import { lazyWithRetry as lazy } from "@/lib/lazyWithRetry";

export const WordPressSettings = lazy(
  () => import("@/pages/WordPressSettings"),
);
export const ShopifySettings = lazy(
  () => import("@/pages/ShopifySettings/index"),
);
