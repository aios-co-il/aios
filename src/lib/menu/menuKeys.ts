import { ORPHAN_MODULES } from "./menuExtraModules";
import { MENU_TABS } from "./menuTabs";
import type { MenuTabId } from "./menuTypes";

export type SectionKey = `${MenuTabId}:${string}`;

/** The `<tabId>:<sectionLabel>` key of a section. */
export function sectionKey(tabId: MenuTabId, sectionLabel: string): SectionKey {
  return `${tabId}:${sectionLabel}` as SectionKey;
}

/** Decode a parent_menu_key shaped `tab:<tabId>:<sectionLabel>` */
export function parseParentMenuKey(
  parentMenuKey: string | null | undefined,
): { tabId: MenuTabId; sectionLabel: string } | null {
  if (!parentMenuKey || !parentMenuKey.startsWith("tab:")) {
    return null;
  }
  const rest = parentMenuKey.slice(4);
  const i = rest.indexOf(":");
  if (i === -1) {
    return null;
  }
  return {
    tabId: rest.slice(0, i) as MenuTabId,
    sectionLabel: rest.slice(i + 1),
  };
}

/** Encode a parent_menu_key that moves a module to a tab and section. */
export function buildParentMenuKey(
  tabId: MenuTabId,
  sectionLabel: string,
): string {
  return `tab:${tabId}:${sectionLabel}`;
}

/** Resolve which sidebar tab owns a tenant route (e.g. `/recordings` → `marketing`). */
export function tabIdForRoute(route: string): MenuTabId | undefined {
  const normalized = route.startsWith("/") ? route : `/${route}`;
  for (const tab of MENU_TABS) {
    for (const section of tab.sections) {
      for (const item of section.items) {
        if (
          normalized === item.route ||
          normalized.startsWith(`${item.route}/`)
        ) {
          return tab.id;
        }
      }
    }
  }
  for (const item of ORPHAN_MODULES) {
    if (normalized === item.route || normalized.startsWith(`${item.route}/`)) {
      return "admin";
    }
  }
  if (normalized === "/marketing" || normalized.startsWith("/marketing/")) {
    return "marketing";
  }
  return undefined;
}
