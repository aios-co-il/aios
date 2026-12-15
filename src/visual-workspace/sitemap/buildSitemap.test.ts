import { describe, expect, it } from "vitest";

import type { MenuItem } from "@/hooks/useMenuItems";
import { MENU_TABS } from "@/lib/menuStructure";

import { buildSitemap } from "./buildSitemap";

const [firstTab, secondTab] = MENU_TABS;
const firstModule = firstTab.sections[0].items[0];
const targetSection = secondTab.sections[0].label;

/** A tenant override row. */
function item(fields: Partial<MenuItem>): MenuItem {
  return {
    id: "m1",
    menu_key: "x",
    custom_label: null,
    is_visible: true,
    sort_order: 0,
    parent_menu_key: null,
    ...fields,
  } as MenuItem;
}

/** The column holding a module. */
function columnOf(
  columns: ReturnType<typeof buildSitemap>["columns"],
  key: string,
) {
  return columns.find((c) => c.modules.some((n) => n.module.key === key))?.id;
}

describe("buildSitemap", () => {
  it("places a moved module in its target section and a hidden one in the hidden column", () => {
    const moved = buildSitemap([
      item({
        menu_key: firstModule.key,
        parent_menu_key: `tab:${secondTab.id}:${targetSection}`,
      }),
    ]);
    const hidden = buildSitemap([
      item({ menu_key: firstModule.key, is_visible: false }),
    ]);

    expect(columnOf(moved.columns, firstModule.key)).toBe(
      `tab:${secondTab.id}:${targetSection}`,
    );
    expect(columnOf(hidden.columns, firstModule.key)).toBe("hidden");
    expect(moved.columns.slice(-2).map((c) => c.id)).toEqual([
      "orphans",
      "hidden",
    ]);
  });

  it("carries tab and section renames into the columns and the sidebar overlay", () => {
    const section = firstTab.sections[0].label;
    const { columns, overlay } = buildSitemap([
      item({ menu_key: `tab:${firstTab.id}`, custom_label: "Tab!" }),
      item({
        menu_key: `section:${firstTab.id}:${section}`,
        custom_label: "Sec!",
      }),
    ]);

    expect(columns[0]).toMatchObject({
      customTabLabel: "Tab!",
      customSectionLabel: "Sec!",
    });
    expect(overlay.tabLabels.get(firstTab.id)).toBe("Tab!");
    expect(overlay.sectionLabels.get(`${firstTab.id}:${section}`)).toBe("Sec!");
  });
});
