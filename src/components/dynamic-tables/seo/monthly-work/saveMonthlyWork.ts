import { getErrorMessage } from "@functions/_shared/errors/error-message";
import {
  sanitizeSeoMonthlyWork,
  type SeoMonthlyWork,
} from "@/lib/seoMonthlyWork";
import { supabase } from "@/integrations/supabase/client";
import type { SeoMonthStatus } from "./monthlyWorkTypes";

/** Inputs for saving the month's work log. */
export interface SaveMonthlyWorkInput {
  userId?: string;
  /** Existing row's tenant, else the client's home tenant, else the report/session tenant. */
  saveTenantId: string;
  clientId: string;
  month: string;
  status: SeoMonthStatus;
  work: SeoMonthlyWork;
}

/**
 * Upserts the month's row on (client_id, month), so a shared-agency client
 * never gets a second row under another tenant. Returns the cleaned work.
 */
export async function saveMonthlyWork({
  userId,
  saveTenantId,
  clientId,
  month,
  status,
  work,
}: SaveMonthlyWorkInput): Promise<SeoMonthlyWork> {
  if (!userId) {
    throw new Error("חסר משתמש");
  }
  if (!saveTenantId) {
    throw new Error("חסר טננט לשמירה");
  }
  const cleaned = sanitizeSeoMonthlyWork(work);
  const { error } = await supabase.from("seo_monthly_updates").upsert(
    {
      client_id: clientId,
      tenant_id: saveTenantId,
      month,
      status,
      notes: cleaned.summary || null,
      work: cleaned,
      updated_by: userId,
    },
    { onConflict: "client_id,month" },
  );
  if (error) {
    throw error;
  }
  return cleaned;
}

/** Toast text for a failed save; points at the missing migration when relevant. */
export function saveErrorMessage(err: unknown): string {
  const msg = typeof err === "string" ? "" : getErrorMessage(err, "");

  if (
    msg.includes("work") &&
    (msg.includes("column") || msg.includes("schema"))
  ) {
    return "עמודת העבודה עדיין לא קיימת בפרודקשן — צריך להריץ את המיגרציה seo_monthly_work_jsonb";
  }
  return msg || "שגיאה בשמירה";
}
