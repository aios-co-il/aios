import { ShoppingBag } from "lucide-react";
import type { MenuModule } from "./menuTypes";

export const SHOPIFY_INTEGRATION_MENU: MenuModule & { parentKey: string } = {
  key: "shopify-settings",
  parentKey: "lead-integrations",
  label: "Shopify",
  route: "/shopify-settings",
  icon: ShoppingBag,
};
