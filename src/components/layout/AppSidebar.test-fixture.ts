import type { MenuItem } from "@/hooks/useMenuItems";

/** Build a menu_items row with defaults. */
export function menuItem(
  menuKey: string,
  overrides: Partial<MenuItem> = {},
): MenuItem {
  return {
    id: menuKey,
    menu_key: menuKey,
    custom_label: null,
    original_label: menuKey,
    is_visible: true,
    sort_order: 0,
    icon: null,
    route: `/${menuKey}`,
    ...overrides,
  };
}
