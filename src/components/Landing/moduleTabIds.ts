/** The id of the one panel every module tab controls. */
export const MODULE_PANEL_ID = "system-module-panel";

/** The id of a module's tab, which labels the panel while it is chosen. */
export function moduleTabId(key: string) {
  return `system-module-tab-${key}`;
}
