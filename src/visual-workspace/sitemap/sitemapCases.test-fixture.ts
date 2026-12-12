import { prng } from "@/components/dynamic-tables/category-sync/categorySyncCases.test-fixture";
import type { MenuItem } from "@/hooks/useMenuItems";
import {
  INTEGRATION_SETTINGS,
  MENU_TABS,
  ORPHAN_MODULES,
  SUB_MODULES,
} from "@/lib/menuStructure";

/** Picks one item of `list`. */
function pickOf<T>(r: () => number, list: ReadonlyArray<T>): T {
  return list[Math.floor(r() * list.length)];
}

const MODULE_KEYS = [
  ...MENU_TABS.flatMap((t) =>
    t.sections.flatMap((s) => s.items.map((i) => i.key)),
  ),
  ...ORPHAN_MODULES.map((m) => m.key),
  ...SUB_MODULES.map((m) => m.key),
  ...INTEGRATION_SETTINGS.map((m) => m.key),
  "unknown-module",
];

const OTHER_KEYS = MENU_TABS.flatMap((t) => [
  `tab:${t.id}`,
  ...t.sections.map((s) => `section:${t.id}:${s.label}`),
]);

const PARENTS = [
  ...MENU_TABS.flatMap((t) => [
    ...t.sections.map((s) => `tab:${t.id}:${s.label}`),
    `tab:${t.id}:מדור חדש`,
  ]),
  "tab:no-such-tab:x",
  "garbage",
];

/** A seeded list of tenant menu overrides. */
export function sitemapCase(seed: number): Array<MenuItem> {
  const r = prng(seed * 7919 + 13);
  return Array.from({ length: Math.floor(r() * 14) }, (_, i) => ({
    id: `m${i}`,
    menu_key: r() < 0.8 ? pickOf(r, MODULE_KEYS) : pickOf(r, OTHER_KEYS),
    custom_label: r() < 0.4 ? `שם ${i}` : null,
    original_label: "x",
    is_visible: r() < 0.8,
    sort_order: pickOf(r, [0, 5, 50, 100, 150]),
    icon: null,
    route: "/x",
    parent_menu_key: r() < 0.5 ? null : pickOf(r, PARENTS),
  }));
}
