import type { Json } from "@/integrations/supabase/types";
import { z } from "zod";

export const ALERT_FILTERS = ["all", "critical", "warning", "info"] as const;

/** Whether the saved alert filter is one offered by the UI. */
export function isAlertFilter(value: string): value is AlertFilter {
  return (ALERT_FILTERS as ReadonlyArray<string>).includes(value);
}

export type AlertFilter = (typeof ALERT_FILTERS)[number];

/** Read the alert message displayed by the alert card. */
export function getAlertMessage(details: Json): string | number | null {
  return alertDetailsSchema.parse(details).message;
}

export const severityConfig = {
  critical: {
    label: "קריטיות",
    color: "bg-red-500",
    border: "border-red-200 bg-red-50/50",
    text: "text-red-700",
  },
  warning: {
    label: "אזהרות",
    color: "bg-amber-500",
    border: "border-amber-200 bg-amber-50/50",
    text: "text-amber-700",
  },
  info: {
    label: "מידע",
    color: "bg-blue-500",
    border: "border-blue-200 bg-blue-50/50",
    text: "text-blue-700",
  },
} as const;

export const alertTypeLabels: Record<string, string> = {
  cpl_spike: "CPL חורג",
  ad_disapproved: "מודעה לא מאושרת",
  campaign_stopped: "קמפיין הושהה",
  account_disabled: "חשבון פרסום הושבת / הוגבל",
  ad_account_billing_issue: "בעיית חיוב בחשבון הפרסום",
  no_live_ads: "אין מודעה באוויר והדוח פעיל",
  campaign_with_issues: "תקלה בקמפיין",
  budget_exhausted: "תקציב מוצה",
  low_delivery: "אספקה נמוכה",
};

export type Alert = {
  id: string;
  client_id: string | null;
  campaign_id: string;
  campaign_name: string | null;
  ad_account_id: string | null;
  alert_type: string;
  severity: "info" | "warning" | "critical";
  details: Json;
  acknowledged_at: string | null;
  resolved_at: string | null;
  created_at: string;
};

const alertDetailsSchema = z
  .object({
    message: z
      .union([
        z.string(),
        z.custom<number>((value) => typeof value === "number"),
      ])
      .nullable()
      .catch(null),
  })
  .catch({ message: null });
