import { MessageCircle, Webhook, type LucideIcon } from "lucide-react";
import { integrationHasCredential } from "@/lib/tenantIntegrationsClient";
import type { ChatProviderRows } from "./useChatProviderRows";

/** One provider card's content and its integration row. */
export interface ChatProvider {
  id: string;
  name: string;
  description: string;
  icon: LucideIcon;
  color: string;
  features: Array<string>;
  integration: { id: string; user_id: string | null } | null | undefined;
  isActive: boolean;
  hasApiKey: boolean;
  settingsPath: string;
  badge?: string;
}

/** The provider cards, in page order. */
export function buildChatProviders(
  rows: ChatProviderRows,
): Array<ChatProvider> {
  const { manychat, greenApi, manusWa, metaWhatsApp } = rows;
  return [
    {
      id: "meta_whatsapp",
      name: "Meta WhatsApp הרשמי",
      description:
        "WhatsApp Business Platform הרשמי, בחיבור ישיר ומאובטח דרך Meta.",
      icon: MessageCircle,
      color: "from-emerald-500 to-green-700",
      features: [
        "Embedded Signup רשמי של Meta",
        "מספר חדש או Coexistence עם WhatsApp Business",
        "שליחה וקבלת הודעות בזמן אמת",
        "סנכרון היסטוריה במספר קיים",
      ],
      integration: metaWhatsApp,
      isActive: !!metaWhatsApp?.is_active,
      hasApiKey: !!metaWhatsApp,
      settingsPath: "/meta-whatsapp-settings",
      badge: "רשמי",
    },
    {
      id: "manychat",
      name: "ManyChat",
      description:
        "פלטפורמת צ'אט והודעות עם אוטומציות מתקדמות ותמיכה ב-Facebook Messenger",
      icon: MessageCircle,
      color: "from-blue-500 to-blue-600",
      features: [
        "אינטגרציה עם Facebook Messenger",
        "סנכרון אוטומטי של contacts",
        "תמיכה בטאגים ואוטומציות",
        "שליחת הודעות ותבניות",
      ],
      integration: manychat,
      isActive: !!manychat?.is_active,
      hasApiKey: manychat ? integrationHasCredential(manychat) : false,
      settingsPath: "/manychat-settings",
    },
    {
      id: "green_api",
      name: "Green API (אישי)",
      description:
        "חבר את חשבון Green API האישי שלך. כל משתמש מחבר את החשבון שלו באופן עצמאי.",
      icon: Webhook,
      color: "from-green-500 to-green-600",
      features: [
        "חיבור ישיר ל-WhatsApp Business",
        "שליחת הודעות ותמונות",
        "קבלת הודעות בזמן אמת",
        "תמיכה בקבוצות ורשימות שידור",
      ],
      integration: greenApi,
      isActive: !!greenApi?.is_active,
      hasApiKey: greenApi ? integrationHasCredential(greenApi) : false,
      settingsPath: "/green-api-settings",
      badge: "חדש",
    },
    {
      id: "manus_wa",
      name: "Manus WhatsApp",
      description:
        "חיבור WhatsApp דרך ה-Gateway של Manus. לכל משתמש instance עצמאי.",
      icon: Webhook,
      color: "from-emerald-500 to-teal-600",
      features: [
        "שליחת טקסט / תמונות / קבצים",
        "קבלת הודעות נכנסות ו-ACKs",
        "Webhook מאובטח בסוד פרטי",
      ],
      integration: manusWa,
      isActive: !!manusWa?.is_active,
      hasApiKey: manusWa ? integrationHasCredential(manusWa) : false,
      settingsPath: "/manus-wa-settings",
      badge: "חדש",
    },
  ];
}
