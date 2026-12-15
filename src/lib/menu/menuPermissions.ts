import { MENU_TABS } from "./menuTabs";
import { ORPHAN_MODULES, SUB_MODULES } from "./menuExtraModules";
import { INTEGRATION_SETTINGS } from "./menuIntegrationSettings";
import type { MenuModule } from "./menuTypes";

// ─────────────────────────────────────────────────────────────────────────────
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Explicit permission overrides for menu keys that are NOT part of the static
 * catalog above (e.g. keys that only exist as tenant `menu_items` rows or
 * legacy deep-link keys), or whose permission differs from the default rule.
 * Keys present in MENU_TABS/SUB_MODULES/etc. should carry their override on
 * the module's `permission` field instead.
 */
const PERMISSION_KEY_OVERRIDES: Record<string, string> = {
  skins: "agents",
  "carmen-access": "agents",
};

/** Lazily-built lookup of explicit `permission` values across all module catalogs. */
let explicitPermissionByKey: Map<string, string> | null = null;

/** Map each module that names its own `permission`, over the overrides. */
function buildExplicitPermissionMap(): Map<string, string> {
  const map = new Map<string, string>(Object.entries(PERMISSION_KEY_OVERRIDES));
  const modules: Array<MenuModule> = [
    ...MENU_TABS.flatMap((tab) => tab.sections.flatMap((s) => s.items)),
    ...SUB_MODULES,
    ...INTEGRATION_SETTINGS,
    ...ORPHAN_MODULES,
  ];
  for (const m of modules) {
    if (m.permission) {
      map.set(m.key, m.permission);
    }
  }
  return map;
}

/**
 * Resolve the permission id for a menu key.
 * Explicit `permission` value (or override) if set, else key.replace(/-/g, "_").
 */
export function permissionForMenuKey(key: string): string {
  if (!explicitPermissionByKey) {
    explicitPermissionByKey = buildExplicitPermissionMap();
  }
  return explicitPermissionByKey.get(key) ?? key.replace(/-/g, "_");
}
