import { describe, expect, it } from "vitest";
import {
  INTEGRATION_SETTINGS,
  MENU_TABS,
  ORPHAN_MODULES,
  SUB_MODULES,
  buildParentMenuKey,
  parseParentMenuKey,
  permissionForMenuKey,
  sectionKey,
  tabIdForRoute,
  type MenuModule,
} from "./menuStructure";

describe("menu catalog", () => {
  it("keeps every tab, section and module", () => {
    const catalog = {
      tabs: MENU_TABS.map((tab) => ({
        id: tab.id,
        label: tab.label,
        icon: iconName(tab.icon),
        sections: tab.sections.map((section) => ({
          label: section.label,
          items: section.items.map(describeModule),
        })),
      })),
      subModules: SUB_MODULES.map((m) => ({
        ...describeModule(m),
        parentKey: m.parentKey,
      })),
      orphans: ORPHAN_MODULES.map(describeModule),
      integrationSettings: INTEGRATION_SETTINGS.map(describeModule),
    };

    expect(catalog).toMatchSnapshot();
  });

  it("resolves permissions, section keys and routes", () => {
    const keys = [
      "skins",
      "carmen-access",
      "dmm-dashboard",
      "wa-gateway",
      "time-tracking",
      "unknown-key",
    ];

    expect(keys.map(permissionForMenuKey)).toMatchSnapshot();
    expect(sectionKey("daily", "צוות")).toBe("daily:צוות");
    expect(buildParentMenuKey("sales", "כלים")).toBe("tab:sales:כלים");
    expect(parseParentMenuKey("tab:sales:כלים")).toEqual({
      tabId: "sales",
      sectionLabel: "כלים",
    });
    expect(parseParentMenuKey("sales")).toBeNull();
    expect(
      ["/leads", "/home", "/marketing/seo", "/gmail/x", "/nope"].map(
        tabIdForRoute,
      ),
    ).toEqual(["sales", "admin", "marketing", "marketing", undefined]);
  });
});

/** A module as plain data, with its icon by name. */
function describeModule(m: MenuModule) {
  return { ...m, icon: iconName(m.icon) };
}

/** Lucide icons are forwardRef objects named by displayName. */
function iconName(icon: { displayName?: string }) {
  return icon.displayName;
}
