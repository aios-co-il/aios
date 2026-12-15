import type { MenuItem } from "@/hooks/useMenuItems";
import { type MenuTabId, parseParentMenuKey } from "@/lib/menuStructure";

/** Tenant menu overrides as the sidebar applies them. */
export type SidebarOverlay = {
  tabLabels: Map<MenuTabId, string>;
  sectionLabels: Map<string, string>; // key = `${tabId}:${sectionLabel}`
  /** module key → effective placement (or null = removed from default home) */
  moduleHome: Map<string, { tabId: MenuTabId; sectionLabel: string }>;
};

/** The sidebar overlay of a tenant's menu_items: renamed tabs and sections, moved modules. */
export function computeSidebarOverlay(
  menuItems: Array<MenuItem>,
): SidebarOverlay {
  const tabLabels = new Map<MenuTabId, string>();
  const sectionLabels = new Map<string, string>();
  const moduleHome = new Map<
    string,
    { tabId: MenuTabId; sectionLabel: string }
  >();

  for (const m of menuItems) {
    if (
      m.menu_key.startsWith("tab:") &&
      !m.menu_key.includes(":", 4) &&
      m.custom_label
    ) {
      tabLabels.set(m.menu_key.slice(4) as MenuTabId, m.custom_label);
    } else if (m.menu_key.startsWith("section:") && m.custom_label) {
      const rest = m.menu_key.slice(8);
      sectionLabels.set(rest, m.custom_label);
    } else {
      const parsed = parseParentMenuKey(m.parent_menu_key);
      if (parsed) {
        moduleHome.set(m.menu_key, parsed);
      }
    }
  }
  return { tabLabels, sectionLabels, moduleHome };
}
