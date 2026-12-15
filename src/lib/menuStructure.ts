/**
 * Single source of truth for the sidebar / sitemap structure.
 * Both AppSidebar and the Visual Workspace consume this catalog.
 *
 * Override mechanism (stored per-tenant in `menu_items`):
 *   - menu_key === module key            → custom_label / is_visible / sort_order / parent_menu_key
 *   - menu_key === `tab:<tabId>`         → custom_label for a tab name
 *   - menu_key === `section:<tabId>:<sectionLabel>` → custom_label for a section name
 *   - parent_menu_key on a module row, when shaped as `tab:<tabId>:<sectionLabel>`,
 *     reassigns that module to a different tab+section (drag-and-drop in workspace)
 */
export { INTEGRATION_SETTINGS } from "./menu/menuIntegrationSettings";
export { MENU_TABS } from "./menu/menuTabs";
export { ORPHAN_MODULES, SUB_MODULES } from "./menu/menuExtraModules";
export { permissionForMenuKey } from "./menu/menuPermissions";
export {
  buildParentMenuKey,
  parseParentMenuKey,
  sectionKey,
  tabIdForRoute,
  type SectionKey,
} from "./menu/menuKeys";
export type {
  MenuModule,
  MenuSection,
  MenuTab,
  MenuTabId,
} from "./menu/menuTypes";
