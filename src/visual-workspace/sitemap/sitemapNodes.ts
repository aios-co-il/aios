import type { MenuItem } from "@/hooks/useMenuItems";
import { MENU_TABS, type MenuModule } from "@/lib/menuStructure";

import type { SitemapColumn, SitemapNode } from "./buildSitemap";

/** A module's node with its sub-pages and the tenant's overrides. */
export function buildNode(
  mod: MenuModule,
  itemByKey: Map<string, MenuItem>,
  childrenByParent: Map<string, Array<MenuModule>>,
): SitemapNode {
  const item = itemByKey.get(mod.key);
  return {
    module: mod,
    children: childrenByParent.get(mod.key) || [],
    hidden: item ? !item.is_visible : false,
    customLabel: item?.custom_label || null,
  };
}

/** A module of the default menu, by key. */
export function findModuleByKey(key: string): MenuModule | null {
  for (const tab of MENU_TABS) {
    for (const section of tab.sections) {
      const m = section.items.find((i) => i.key === key);
      if (m) {
        return m;
      }
    }
  }
  return null;
}

/** The column of hidden modules, or of modules with no menu path. */
export function specialColumn(kind: "hidden" | "orphans"): SitemapColumn {
  return {
    id: kind,
    tabId: null,
    tabLabel: kind === "hidden" ? "מוסתר" : "אחר",
    sectionLabel: kind === "hidden" ? "לא בשימוש" : "אין דרך ישירה",
    customSectionLabel: null,
    customTabLabel: null,
    modules: [],
    isSpecial: kind,
  };
}
