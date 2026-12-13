import type { ReactNode } from "react";
import { Facebook, ShoppingCart } from "lucide-react";
import {
  defaultCategoryForCreate,
  ECOMMERCE_CATEGORY,
} from "@/lib/crmTableCategories";
import type { AdAccount } from "./adAccount";

/** What differs between the Facebook Insights and Ecommerce table dialogs. */
export interface FacebookTableVariant {
  integrationType: "facebook_insights" | "facebook_ecommerce";
  syncFunction: string;
  /** Text shown before the initial sync starts, if any. */
  syncNotice?: string;
  createdToast: string;
  category: (typed: string) => string;
  categoryPlaceholder: string;
  width: string;
  titleIcons: ReactNode;
  title: string;
  description: string;
  idPrefix: string;
  tableNamePlaceholder: string;
  currencyText: (account: AdAccount) => string | undefined;
}

/** The Facebook Insights report table. */
export const INSIGHTS_VARIANT: FacebookTableVariant = {
  integrationType: "facebook_insights",
  syncFunction: "sync-facebook-insights",
  createdToast: "טבלת Facebook Insights נוצרה בהצלחה",
  category: (typed) => typed || "Facebook Insights",
  categoryPlaceholder: "Facebook Insights",
  width: "sm:max-w-[520px]",
  titleIcons: <Facebook className="h-5 w-5 text-blue-600" />,
  title: "יצירת טבלת Facebook Insights",
  description:
    "הזן מזהה חשבון מודעות, אמת אותו וצור דוח בלי לטעון את כל החשבונות.",
  idPrefix: "",
  tableNamePlaceholder: "למשל: דוח בילבי Facebook",
  currencyText: (account) => account.currency,
};

/** The Facebook Ecommerce (sales) report table. */
export const ECOMMERCE_VARIANT: FacebookTableVariant = {
  integrationType: "facebook_ecommerce",
  syncFunction: "sync-facebook-ecommerce",
  syncNotice: "מסנכרן נתוני מכירות מפייסבוק...",
  createdToast: "טבלת Facebook Ecommerce נוצרה בהצלחה",
  category: (typed) =>
    typed.trim() || defaultCategoryForCreate("facebook_ecommerce"),
  categoryPlaceholder: ECOMMERCE_CATEGORY,
  width: "sm:max-w-[500px]",
  titleIcons: (
    <>
      <ShoppingCart className="h-5 w-5 text-green-600" />
      <Facebook className="h-5 w-5 text-blue-600" />
    </>
  ),
  title: "יצירת טבלת Facebook Ecommerce",
  description:
    "הזן מזהה חשבון מודעות, אמת אותו וצור דוח מכירות בלי לטעון את כל החשבונות.",
  idPrefix: "ecommerce-",
  tableNamePlaceholder: "למשל: מכירות בילבי Facebook",
  currencyText: (account) => account.currency || "ILS",
};
