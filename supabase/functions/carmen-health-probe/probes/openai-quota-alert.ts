import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import { OPENAI_QUOTA_OUT_WHATSAPP } from "../../_shared/openai/quota-alert.ts";
import type { CheckRow } from "../check-row.ts";
import { DAVID_TENANT } from "../config.ts";

/**
 * Alert on state flip (ok→down) — WhatsApp via claude_notify_david + a row
 * the intel feed picks up. Deduped by comparing to the previous check.
 */
export async function alertOnOpenAIQuotaFlip(
  supabase: SupabaseClient,
  quota: CheckRow,
): Promise<void> {
  const { data: prev } = await supabase
    .from("service_health_checks")
    .select("status")
    .eq("service", "openai_quota")
    .order("checked_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (quota.status === "down" && prev && prev.status !== "down") {
    await supabase.from("integration_alerts_log").insert({
      tenant_id: DAVID_TENANT,
      provider: "openai",
      alert_type: "quota_out",
      reason: "בדיקת קנרית מחויבת נכשלה — הקרדיט ב-OpenAI נגמר",
    });
    await supabase
      .rpc("claude_notify_david", {
        p_message: OPENAI_QUOTA_OUT_WHATSAPP,
      })
      .then(
        () => {},
        (e: unknown) => console.error("[probe] notify failed", e),
      );
  }
  if (quota.status === "ok" && prev && prev.status === "down") {
    await supabase.from("integration_alerts_log").insert({
      tenant_id: DAVID_TENANT,
      provider: "openai",
      alert_type: "reconnected",
      reason: "הקרדיט ב-OpenAI חזר לפעול",
    });
  }
}
