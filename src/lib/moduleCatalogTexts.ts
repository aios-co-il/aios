/**
 * Texts of the permission catalog in modules.ts: descriptions, label overrides, and the
 * permissions that have no menu entry.
 */
import type { ModuleConfig } from "./modules";

// ─────────────────────────────────────────────────────────────────────────────
// תיאורים (משמרים את הטקסטים מה-catalog הידני הקודם)
// ─────────────────────────────────────────────────────────────────────────────

export const DESCRIPTIONS: Record<string, string> = {
  dashboard: "צפייה בדשבורד הראשי",
  crm_dashboard: "דשבורד ניהול לקוחות עם Health Score ודגלים",
  clients: "צפייה ועריכת לקוחות",
  client_onboarding: "ניהול תהליך קליטת לקוחות חדשים",
  tasks: "ניהול משימות",
  time_tracking: "שעון נוכחות ומעקב שעות",
  recordings: "ניהול הקלטות מכל המקורות",
  chat: "מודול צ'אט עם לקוחות ולידים",
  team_chat: "תקשורת פנים-ארגונית בסגנון Slack",
  gmail: "שליחת וקבלת מיילים דרך Gmail",
  signatures: "ניהול מסמכים וחתימות דיגיטליות",
  sales_dashboard: "דשבורד ייעודי למכירות",
  leads: "צפייה ועריכת לידים",
  sales_people: "צפייה ועריכת אנשי מכירות",
  campaigners: "צפייה ועריכת קמפיינרים",
  products: "ניהול מוצרים ושירותים",
  social_media: "ניהול פוסטים ולוח שנה לרשתות חברתיות",
  campaign_alerts: "התראות וניטור קמפיינים",
  broadcast: "רשימות דיוור, טמפלייטים ושליחה המונית ב-WhatsApp ובמייל",
  dynamic_tables: "יצירת דשבורדים וטבלאות מותאמות אישית",
  site_analytics: "מעקב אנליטיקס ונתוני אתר",
  rank_tracking: "מעקב דירוגי מילות מפתח בגוגל",
  ai_detection: "מעקב אחר נראות המותג במנועי AI",
  agencies: "צפייה ועריכת סוכנויות",
  suppliers: "צפייה ועריכת ספקים",
  tenants: "ניהול ארגונים ומנויים (מנהל בלבד)",
  users: "הוספה ועריכת משתמשים",
  automations: "הגדרת אוטומציות מבוססות טריגרים",
  agents: "ניהול והפעלת סוכני AI",
  integrations: "גישה למסך האינטגרציות המרכזי",
  lead_integrations: "ניהול אינטגרציות לידים, פייסבוק, גוגל ועוד",
  chat_integrations: "ניהול אינטגרציות צ'אט",
  manychat_settings: "אינטגרציה עם ManyChat",
  green_api_settings: "אינטגרציה עם Green API (WhatsApp)",
  manus_wa_settings: "אינטגרציה עם Manus WA (WhatsApp)",
  accounting_integrations: "חיבור למערכות הנהלת חשבונות",
  branding: "התאמת לוגו, צבעים ומראה המערכת",
  menu_management: "התאמת תפריט הניווט",
  fields_management: "הוספת שדות מותאמים אישית",
  ai_support: "גישה לצ'אטבוט AI לתמיכה טכנית",
  finance: "גישה מלאה לניהול פיננסי",
  finance_view: "הרשאת צפייה בנתונים פיננסיים בלבד (ללא עריכה)",
  home: "עמוד הבית",
  landing_page_submissions: "פניות מדפי נחיתה",
  site_editor: "עריכה ופרסום של תוכן אתר AIOS: טקסטים, תמונות, עיצוב ופוסטים",
};

/** תוויות עדיפות ל-catalog (כשהתווית בתפריט קצרה/שונה מהתווית בדיאלוג ההרשאות) */
export const LABEL_OVERRIDES: Record<string, string> = {
  clients: "ניהול לקוחות",
  time_tracking: "מעקב זמן",
  signatures: "חתימות דיגיטליות",
  leads: "ניהול לידים",
  sales_people: "ניהול אנשי מכירות",
  campaigners: "ניהול קמפיינרים",
  social_media: "ניהול סושיאל",
  agencies: "ניהול סוכנויות",
  suppliers: "ניהול ספקים",
  users: "ניהול משתמשים",
  branding: "ברנדינג והתאמת מערכת",
  finance: "ניהול כספים",
};

/** מפתחות תפריט שאינם הרשאה (נגישים תמיד) — לא נכללים ב-catalog */
export const NON_PERMISSION_MENU_KEYS = new Set(["my-profile"]);

// ─────────────────────────────────────────────────────────────────────────────
// הרשאות ללא מודול בתפריט (catalog-only)
// ─────────────────────────────────────────────────────────────────────────────

export const EXTRA_PERMISSIONS: Array<ModuleConfig> = [
  {
    id: "client_onboarding",
    label: "קליטת לקוחות",
    description: DESCRIPTIONS.client_onboarding,
    category: "daily",
  },
  {
    id: "site_analytics",
    label: "אנליטיקס אתרים",
    description: DESCRIPTIONS.site_analytics,
    category: "marketing",
  },
  {
    id: "rank_tracking",
    label: "מעקב דירוגים",
    description: DESCRIPTIONS.rank_tracking,
    category: "marketing",
  },
  {
    id: "ai_detection",
    label: "ניטור נראות AI",
    description: DESCRIPTIONS.ai_detection,
    category: "marketing",
  },
  {
    id: "manychat_settings",
    label: "הגדרות ManyChat",
    description: DESCRIPTIONS.manychat_settings,
    category: "marketing",
  },
  {
    id: "green_api_settings",
    label: "הגדרות Green API",
    description: DESCRIPTIONS.green_api_settings,
    category: "marketing",
  },
  {
    id: "manus_wa_settings",
    label: "הגדרות Manus WA",
    description: DESCRIPTIONS.manus_wa_settings,
    category: "marketing",
  },
  {
    id: "site_editor",
    label: "עריכת האתר",
    description: DESCRIPTIONS.site_editor,
    category: "special",
  },
  {
    id: "finance_view",
    label: "צפייה בנתונים פיננסיים",
    description: DESCRIPTIONS.finance_view,
    category: "special",
  },
];
