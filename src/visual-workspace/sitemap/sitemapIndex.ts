import type { MenuItem } from "@/hooks/useMenuItems";
import {
  INTEGRATION_SETTINGS,
  type MenuModule,
  type MenuTabId,
  SUB_MODULES,
  parseParentMenuKey,
} from "@/lib/menuStructure";

/**
 * A tenant's menu overrides indexed for the sitemap: each row by its key,
 * sub-modules and integration settings by their parent, and the modules the
 * tenant moved to another tab section.
 */
export function indexMenuItems(menuItems: Array<MenuItem>) {
  // 1. Index overrides by key
  const itemByKey = new Map<string, MenuItem>();
  for (const m of menuItems) {
    itemByKey.set(m.menu_key, m);
  }

  // 2. Map sub-modules / integration settings by parent
  const childrenByParent = new Map<string, Array<MenuModule>>();
  for (const sub of [...SUB_MODULES, ...INTEGRATION_SETTINGS]) {
    const arr = childrenByParent.get(sub.parentKey) || [];
    arr.push(sub);
    childrenByParent.set(sub.parentKey, arr);
  }

  // 3. Re-parent overrides: the tab section each moved module now lives in
  const moduleHomeOverrides = new Map<
    string,
    { tabId: MenuTabId; sectionLabel: string }
  >();
  for (const m of menuItems) {
    const parsed = parseParentMenuKey(m.parent_menu_key);
    if (parsed) {
      moduleHomeOverrides.set(m.menu_key, parsed);
    }
  }
  return { itemByKey, childrenByParent, moduleHomeOverrides };
}
