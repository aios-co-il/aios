import { Store } from "lucide-react";

type IntegrationCard = {
  icon: React.ReactNode;
  title: string;
  description: string;
  features: Array<string>;
  isConnected: boolean;
  route: string;
  gradient: string;
};

export function shopifyIntegrationCard(shopifyStore: unknown): IntegrationCard {
  return {
    icon: <Store className="h-6 w-6" />,
    title: "Shopify",
    description: "חיבור חנות Shopify ומשיכת הזמנות לדוחות מכירות ודופק",
    features: [
      "חיבור Admin API (אפליקציה מותאמת)",
      "סנכרון הזמנות, מוצרים ולקוחות",
      "דוחות מכירות ודופק כמו WooCommerce",
    ],
    isConnected: !!shopifyStore,
    route: "shopify-settings",
    gradient: "bg-gradient-to-r from-lime-600 to-green-800",
  };
}
