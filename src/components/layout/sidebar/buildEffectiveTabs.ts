import { MENU_TABS, type MenuSection, type MenuTab } from "@/lib/menuStructure";
import type { MenuItem } from "@/hooks/useMenuItems";
import { computeSidebarOverlay } from "@/visual-workspace/sitemap/sidebarOverlay";

type SidebarOverlay = ReturnType<typeof computeSidebarOverlay>;
type MenuModule = MenuSection["items"][number];

/**
 * The menu tabs with the Visual Workspace overrides applied: renamed tabs and
 * sections, and modules moved to another tab or section.
 */
export function buildEffectiveTabs(menuItems: Array<MenuItem>): Array<MenuTab> {
  const overlay = computeSidebarOverlay(menuItems);
  const tabs = MENU_TABS.map((tab) => relabelTab(tab, overlay));
  for (const [moduleKey, target] of overlay.moduleHome) {
    const original = findModule(moduleKey);
    const targetTab = tabs.find((t) => t.id === target.tabId);
    if (!original || !targetTab) {
      continue;
    }
    const targetSection = findOrAddSection(targetTab, target, overlay);
    if (!targetSection.items.some((i) => i.key === moduleKey)) {
      targetSection.items.push(original);
    }
  }
  return tabs;
}

/** Copy a tab with overlay labels, dropping modules reassigned elsewhere. */
function relabelTab(tab: MenuTab, overlay: SidebarOverlay): MenuTab {
  return {
    ...tab,
    label: overlay.tabLabels.get(tab.id) || tab.label,
    sections: tab.sections.map((section) => ({
      ...section,
      label:
        overlay.sectionLabels.get(`${tab.id}:${section.label}`) ||
        section.label,
      items: section.items.filter((item) => {
        const home = overlay.moduleHome.get(item.key);
        return (
          !home ||
          (home.tabId === tab.id && home.sectionLabel === section.label)
        );
      }),
    })),
  };
}

/** The module with this key in the base menu, if any. */
function findModule(moduleKey: string): MenuModule | undefined {
  for (const tab of MENU_TABS) {
    for (const section of tab.sections) {
      const found = section.items.find((i) => i.key === moduleKey);
      if (found) {
        return found;
      }
    }
  }
  return undefined;
}

/** The target section of a moved module, created at the tab's end when new. */
function findOrAddSection(
  tab: MenuTab,
  target: { tabId: MenuTab["id"]; sectionLabel: string },
  overlay: SidebarOverlay,
): MenuSection {
  const renamed = overlay.sectionLabels.get(
    `${target.tabId}:${target.sectionLabel}`,
  );
  const existing = tab.sections.find(
    (s) => s.label === target.sectionLabel || renamed === s.label,
  );
  if (existing) {
    return existing;
  }
  const added: MenuSection = { label: target.sectionLabel, items: [] };
  tab.sections.push(added);
  return added;
}
