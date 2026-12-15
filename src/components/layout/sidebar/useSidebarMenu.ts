import { useUserPermissions } from "@/hooks/useUserPermissions";
import { useMenuItems } from "@/hooks/useMenuItems";
import { permissionForMenuKey, type MenuSection } from "@/lib/menuStructure";
import { buildEffectiveTabs } from "./buildEffectiveTabs";

/** The sidebar's tabs, and which of a section's modules this user sees. */
export function useSidebarMenu() {
  const { hasPermission, isLoading: isLoadingPermissions } =
    useUserPermissions();
  const { menuItems, isLoading: isLoadingMenuItems } = useMenuItems();
  const visibleKeys = new Set(
    menuItems.filter((m) => m.is_visible).map((m) => m.menu_key),
  );
  const customLabels = new Map<string, string>();
  for (const m of menuItems) {
    if (m.custom_label) {
      customLabels.set(m.menu_key, m.custom_label);
    }
  }

  /** Visible modules the user may open; a module hidden in the DB is skipped. */
  function filterItems(items: MenuSection["items"]) {
    return items.filter((item) => {
      const hidden =
        menuItems.some((m) => m.menu_key === item.key) &&
        !visibleKeys.has(item.key);
      if (hidden) {
        return false;
      }
      return (
        item.key === "my-profile" ||
        hasPermission(permissionForMenuKey(item.key))
      );
    });
  }

  /** The tenant's custom label for a module, else its default. */
  function getLabel(key: string, fallback: string) {
    return customLabels.get(key) || fallback;
  }

  return {
    tabs: buildEffectiveTabs(menuItems),
    filterItems,
    getLabel,
    isLoading: isLoadingMenuItems || isLoadingPermissions,
  };
}
