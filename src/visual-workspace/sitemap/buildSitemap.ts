import type { MenuItem } from "@/hooks/useMenuItems";
import {
  INTEGRATION_SETTINGS,
  MENU_TABS,
  type MenuModule,
  type MenuTab,
  type MenuTabId,
  ORPHAN_MODULES,
  SUB_MODULES,
  parseParentMenuKey,
} from "@/lib/menuStructure";

import { buildNode, findModuleByKey, specialColumn } from "./sitemapNodes";
import { type SidebarOverlay, computeSidebarOverlay } from "./sidebarOverlay";

/** One module on the sitemap, with its sub-pages and tenant overrides. */
export type SitemapNode = {
  module: MenuModule;
  /** sub-modules that hang off this module (settings pages, sub-pages) */
  children: Array<MenuModule>;
  hidden: boolean;
  customLabel: string | null;
};

/** One sitemap column: a tab section, or the orphans / hidden columns. */
export type SitemapColumn = {
  id: string; // tab:<tabId>:<sectionLabel>  OR special: "orphans" / "hidden"
  tabId: MenuTabId | null;
  tabLabel: string;
  sectionLabel: string;
  customSectionLabel: string | null;
  customTabLabel: string | null;
  modules: Array<SitemapNode>;
  isSpecial?: "orphans" | "hidden";
};

/** Pure reducer used by both hook and sidebar overlay. */
export function buildSitemap(menuItems: Array<MenuItem>): {
  columns: Array<SitemapColumn>;
  /** Overlay map for AppSidebar consumption. */
  overlay: SidebarOverlay;
} {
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

  // 3. For each tab+section, gather default modules, then apply re-parent overrides
  type CK = string;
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

  const columnsMap = new Map<CK, SitemapColumn>();
  /** The column of a tab section, created on first use. */
  function ensureColumn(tab: MenuTab, sectionLabel: string): SitemapColumn {
    const id = `tab:${tab.id}:${sectionLabel}`;
    let col = columnsMap.get(id);
    if (!col) {
      col = {
        id,
        tabId: tab.id,
        tabLabel: tab.label,
        sectionLabel,
        customSectionLabel:
          itemByKey.get(`section:${tab.id}:${sectionLabel}`)?.custom_label ||
          null,
        customTabLabel: itemByKey.get(`tab:${tab.id}`)?.custom_label || null,
        modules: [],
      };
      columnsMap.set(id, col);
    }
    return col;
  }

  const seenModuleKeys = new Set<string>();

  // Populate default columns
  for (const tab of MENU_TABS) {
    for (const section of tab.sections) {
      ensureColumn(tab, section.label);
      for (const mod of section.items) {
        const override = moduleHomeOverrides.get(mod.key);
        if (override) {
          continue;
        } // moved elsewhere — handled below
        const col = ensureColumn(tab, section.label);
        col.modules.push(buildNode(mod, itemByKey, childrenByParent));
        seenModuleKeys.add(mod.key);
      }
    }
  }

  // Apply overrides — place modules in their target column even if section/tab is new
  for (const [moduleKey, target] of moduleHomeOverrides) {
    // find the original module def from MENU_TABS
    const mod = findModuleByKey(moduleKey);
    if (!mod) {
      continue;
    }
    const targetTab = MENU_TABS.find((t) => t.id === target.tabId);
    if (!targetTab) {
      continue;
    }
    const col = ensureColumn(targetTab, target.sectionLabel);
    col.modules.push(buildNode(mod, itemByKey, childrenByParent));
    seenModuleKeys.add(moduleKey);
  }

  // Sort modules in each column by sort_order override
  for (const col of columnsMap.values()) {
    col.modules.sort((a, b) => {
      const sa = itemByKey.get(a.module.key)?.sort_order ?? 100;
      const sb = itemByKey.get(b.module.key)?.sort_order ?? 100;
      return sa - sb;
    });
  }

  const hiddenCol = specialColumn("hidden");
  const orphanCol = specialColumn("orphans");

  // Move hidden modules across all columns into the hidden column (still showing in workspace)
  for (const col of columnsMap.values()) {
    col.modules = col.modules.filter((node) => {
      if (node.hidden) {
        hiddenCol.modules.push(node);
        return false;
      }
      return true;
    });
  }

  // Orphans: explicit list
  for (const o of ORPHAN_MODULES) {
    if (seenModuleKeys.has(o.key)) {
      continue;
    }
    orphanCol.modules.push(buildNode(o, itemByKey, childrenByParent));
  }

  const columns = [...columnsMap.values(), orphanCol, hiddenCol];

  // Sidebar overlay: precompute the same data so AppSidebar can render the effective tabs
  const overlay = computeSidebarOverlay(menuItems);

  return { columns, overlay };
}
