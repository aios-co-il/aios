/**
 * modules.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * מקור האמת היחיד לכל המודולים / הרשאות במערכת.
 *
 * ה-catalog נגזר אוטומטית ממבנה התפריט (menuStructure.ts):
 *   tab   → PermissionCategory
 *   module → ModuleConfig (id = permissionForMenuKey(key))
 *
 * כדי להוסיף מודול עתידי:
 *  1. הוסף אותו ל-MENU_TABS ב-menuStructure.ts (עם `permission` רק אם ה-id
 *     שונה מברירת המחדל key.replace(/-/g, "_"))
 *  2. הוסף Route ב-App.tsx עם requiredPermission
 * זהו — הסרגל, דיאלוג ההרשאות וה-catalog מתעדכנים אוטומטית.
 * הרשאות ללא מודול בתפריט מוגדרות ב-EXTRA_PERMISSIONS (moduleCatalogTexts.ts).
 * ─────────────────────────────────────────────────────────────────────────────
 */

import {
  DESCRIPTIONS,
  EXTRA_PERMISSIONS,
  LABEL_OVERRIDES,
  NON_PERMISSION_MENU_KEYS,
} from "./moduleCatalogTexts";
import {
  MENU_TABS,
  ORPHAN_MODULES,
  permissionForMenuKey,
} from "./menuStructure";

export interface ModuleConfig {
  /** מזהה ייחודי – permission id (snake_case) */
  id: string;
  /** תווית לתצוגה בעברית */
  label: string;
  /** תיאור קצר המוצג בדיאלוג ההרשאות */
  description: string;
  /** קטגוריה – חייב להתאים ל-id של PermissionCategory */
  category: string;
}

export interface PermissionCategory {
  /** מזהה קטגוריה */
  id: string;
  /** כותרת לתצוגה */
  label: string;
  /** תיאור קצר */
  description?: string;
  /** מודולים השייכים לקטגוריה זו */
  modules: Array<ModuleConfig>;
}

// ─────────────────────────────────────────────────────────────────────────────
// יצירת ה-catalog מהתפריט
// ─────────────────────────────────────────────────────────────────────────────

function buildPermissionCategories(): Array<PermissionCategory> {
  const seen = new Set<string>();
  const categories: Array<PermissionCategory> = [];
  const categoryById = new Map<string, PermissionCategory>();

  const ensureCategory = (
    id: string,
    label: string,
    description?: string,
  ): PermissionCategory => {
    let cat = categoryById.get(id);
    if (!cat) {
      cat = { id, label, description, modules: [] };
      categoryById.set(id, cat);
      categories.push(cat);
    }
    return cat;
  };

  const addModule = (
    cat: PermissionCategory,
    id: string,
    menuLabel: string,
  ) => {
    if (seen.has(id)) {
      return;
    } // dedupe by permission id — first label wins
    seen.add(id);
    cat.modules.push({
      id,
      label: LABEL_OVERRIDES[id] ?? menuLabel,
      description: DESCRIPTIONS[id] ?? menuLabel,
      category: cat.id,
    });
  };

  // Tabs → categories, menu modules → permissions
  for (const tab of MENU_TABS) {
    const cat = ensureCategory(tab.id, tab.label);
    for (const section of tab.sections) {
      for (const item of section.items) {
        if (NON_PERMISSION_MENU_KEYS.has(item.key)) {
          continue;
        }
        addModule(cat, permissionForMenuKey(item.key), item.label);
      }
    }
  }

  // Orphan modules (routes with no sidebar entry)
  const special = ensureCategory(
    "special",
    "הרשאות מיוחדות",
    "גישה למידע רגיש ומודולים ללא תפריט",
  );
  for (const orphan of ORPHAN_MODULES) {
    addModule(special, permissionForMenuKey(orphan.key), orphan.label);
  }

  // Catalog-only permissions with no menu entry
  for (const extra of EXTRA_PERMISSIONS) {
    const cat = categoryById.get(extra.category) ?? special;
    if (seen.has(extra.id)) {
      continue;
    }
    seen.add(extra.id);
    cat.modules.push({ ...extra, category: cat.id });
  }

  return categories;
}

export const PERMISSION_CATEGORIES: Array<PermissionCategory> =
  buildPermissionCategories();

// ─────────────────────────────────────────────────────────────────────────────
// Backward-compatible exports (שומרים על תאימות לקוד קיים)
// ─────────────────────────────────────────────────────────────────────────────

/** @deprecated השתמש ב-PERMISSION_CATEGORIES במקום */
export const MAIN_MODULES: Array<ModuleConfig> =
  PERMISSION_CATEGORIES.find((c) => c.id === "daily")?.modules ?? [];

/** @deprecated השתמש ב-PERMISSION_CATEGORIES במקום */
export const SALES_MODULES: Array<ModuleConfig> =
  PERMISSION_CATEGORIES.find((c) => c.id === "sales")?.modules ?? [];

/** @deprecated השתמש ב-PERMISSION_CATEGORIES במקום */
export const SETTINGS_MODULES: Array<ModuleConfig> = [
  ...(PERMISSION_CATEGORIES.find((c) => c.id === "settings")?.modules ?? []),
  ...(PERMISSION_CATEGORIES.find((c) => c.id === "admin")?.modules ?? []),
  ...(PERMISSION_CATEGORIES.find((c) => c.id === "integrations")?.modules ??
    []),
];

/** @deprecated השתמש ב-PERMISSION_CATEGORIES במקום */
export const SPECIAL_PERMISSIONS: Array<ModuleConfig> =
  PERMISSION_CATEGORIES.find((c) => c.id === "special")?.modules ?? [];

// ─────────────────────────────────────────────────────────────────────────────
// Utility functions
// ─────────────────────────────────────────────────────────────────────────────

/** מחזיר את כל המודולים מכל הקטגוריות במערך שטוח */
export function getAllModules(): Array<ModuleConfig> {
  return PERMISSION_CATEGORIES.flatMap((cat) => cat.modules);
}

/** מחזיר מודולים לפי קטגוריה */
export function getModulesByCategory(categoryId: string): Array<ModuleConfig> {
  return PERMISSION_CATEGORIES.find((c) => c.id === categoryId)?.modules ?? [];
}

/** מחזיר מודול לפי ID */
export function getModuleById(id: string): ModuleConfig | undefined {
  return getAllModules().find((m) => m.id === id);
}

/** מחזיר קטגוריה לפי ID */
export function getCategoryById(id: string): PermissionCategory | undefined {
  return PERMISSION_CATEGORIES.find((c) => c.id === id);
}
