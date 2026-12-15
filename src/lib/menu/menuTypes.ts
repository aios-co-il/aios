import type { LucideIcon } from "lucide-react";

export type MenuTabId = "daily" | "sales" | "marketing" | "admin";

export type MenuModule = {
  key: string;
  label: string;
  route: string;
  icon: LucideIcon;
  /**
   * Permission id (snake_case) required to see this module.
   * Only set when it differs from the default rule key.replace(/-/g, "_").
   * Resolved via permissionForMenuKey().
   */
  permission?: string;
};

export type MenuSection = {
  label: string;
  items: Array<MenuModule>;
};

export type MenuTab = {
  id: MenuTabId;
  label: string;
  icon: LucideIcon;
  sections: Array<MenuSection>;
};
