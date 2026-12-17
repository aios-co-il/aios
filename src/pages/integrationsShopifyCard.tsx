import { ShoppingCart } from "lucide-react";

/** Integrations hub card for Shopify (kept out of Integrations.tsx for line budget). */
export function buildShopifyIntegrationCard(isConnected: boolean) {
  return {
    icon: <ShoppingCart className="h-6 w-6" />,
    title: "Shopify",
    description: "חיבור חנות Shopify לסנכרון הזמנות והכנסות לדוחות והדופק",
    features: [
      "חיבור באמצעות Custom App ו-Admin API token",
      "סנכרון הזמנות, מוצרים ולקוחות",
      "הכנסות ורכישות בדוחות כמו WooCommerce",
      "בידוד מולטי-טננט מלא",
    ],
    isConnected,
    route: "shopify-settings",
    gradient: "bg-gradient-to-r from-green-700 to-lime-600",
  };
}
