import {
  Bot,
  Brain,
  Coins,
  Contact,
  KeyRound,
  Library,
  MessageCircle,
  Palette,
  PhoneCall,
  Plug,
  ShieldCheck,
  UserRound,
  Workflow,
  type LucideIcon,
} from "lucide-react";

/** One settings section of Carmen's panel, opened at `settings/<section>`. */
export type SettingsSection =
  | "identity"
  | "brain"
  | "skins"
  | "knowledge"
  | "tools"
  | "whatsapp"
  | "automations"
  | "phones"
  | "callers"
  | "permissions"
  | "agents"
  | "approvals"
  | "costs";

/** The settings menu, in the order the root menu lists it. */
export const SETTINGS_SECTIONS: Array<{
  value: SettingsSection;
  label: string;
  hint: string;
  icon: LucideIcon;
}> = [
  {
    value: "identity",
    label: "זהות ופרסונה",
    hint: "פרופיל, סגנון, מצב רוח, קול",
    icon: UserRound,
  },
  {
    value: "brain",
    label: "מוחות, חיבורים ומפתחות AI",
    hint: "בורר המוחות, מודלים מחוברים, המוח הפנימי",
    icon: Brain,
  },
  {
    value: "skins",
    label: "סקינים",
    hint: "תפקידים שכרמן לובשת",
    icon: Palette,
  },
  {
    value: "knowledge",
    label: "ידע וזיכרון",
    hint: "ידע, זיכרון, פרופילים, למידה",
    icon: Library,
  },
  {
    value: "tools",
    label: "כלים, MCP וגישות",
    hint: "מה מותר לכרמן להפעיל",
    icon: Plug,
  },
  {
    value: "whatsapp",
    label: "חיבורי ווטסאפ",
    hint: "חיבור ראשי ומשניים",
    icon: MessageCircle,
  },
  {
    value: "automations",
    label: "אוטומציות ומילות טריגר",
    hint: "מתי כרמן נכנסת לשיחה ובאיזה חיבור",
    icon: Workflow,
  },
  {
    value: "phones",
    label: "מספרי טלפון מאושרים",
    hint: "מי מותר לדבר עם כרמן",
    icon: Contact,
  },
  {
    value: "callers",
    label: "שיחות עם לקוחות ופונים",
    hint: "מה כרמן אומרת למי שאינו בצוות",
    icon: PhoneCall,
  },
  {
    value: "permissions",
    label: "הרשאות",
    hint: "מי עובד עם כרמן ובאילו מוחות",
    icon: KeyRound,
  },
  {
    value: "agents",
    label: "סוכנים וחיבורי AI",
    hint: "סוכני משנה, מפקח, מטרות סוכן",
    icon: Bot,
  },
  {
    value: "approvals",
    label: "אישורים ופיקוח",
    hint: "מה מחכה לאישור",
    icon: ShieldCheck,
  },
  {
    value: "costs",
    label: "עלויות, ריצות ובדיקות",
    hint: "עלות, היסטוריה, Evals",
    icon: Coins,
  },
];
