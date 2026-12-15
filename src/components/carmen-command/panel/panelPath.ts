import { DEFAULT_ASSISTANT_NAME } from "../../../../supabase/functions/_shared/carmen/assistant-name.ts";
import type { SettingsSection } from "./settingsSectionList";
import { SETTINGS_SECTIONS } from "./settingsSectionList";

/** Splits a `?panel=` path into its first segment and all segments. */
export function parsePath(path: string) {
  const parts = path.split("/").filter(Boolean);
  return { head: parts[0] ?? "", parts };
}

/** Parent path for the back button. */
export function parentPath(path: string): string | null {
  if (!path) {
    return null;
  }
  const { head, parts } = parsePath(path);
  if (head.startsWith("tasks")) {
    return "";
  }
  if (head === "task") {
    return "tasks";
  }
  if (head === "new") {
    return parts.length > 1 ? "new" : "tasks";
  }
  if (head === "settings") {
    return parts.length > 2 ? parts.slice(0, 2).join("/") : "";
  }
  return "";
}

/** The settings section a path opens, or null outside `settings/`. */
export function settingsSectionOf(path: string): SettingsSection | null {
  const { head, parts } = parsePath(path);
  return head === "settings" ? (parts[1] as SettingsSection) : null;
}

/** The panel header for a path. */
export function panelTitle(
  path: string,
  assistantName = DEFAULT_ASSISTANT_NAME,
): string {
  const { head, parts } = parsePath(path);
  const sectionMeta = SETTINGS_SECTIONS.find(
    (s) => s.value === settingsSectionOf(path),
  );
  if (head.startsWith("tasks")) {
    return `משימות ${assistantName}`;
  }
  if (head === "task") {
    return parts[1] === "heartbeat" ? "דופק ובדיקות דופק" : "עריכת משימה";
  }
  if (head === "new") {
    return parts.length > 1 ? "משימה חדשה" : "מה ליצור?";
  }
  if (sectionMeta) {
    return sectionMeta.label;
  }
  return assistantName;
}
