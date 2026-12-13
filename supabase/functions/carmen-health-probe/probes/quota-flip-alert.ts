import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import type { CheckRow } from "../check-row.ts";
import { DAVID_TENANT } from "../config.ts";

/** State-flip alert shared by all provider canaries. */
export async function alertOnQuotaFlip(
  supabase: SupabaseClient,
  service: string,
  provider: string,
  row: CheckRow,
  downMsg: string,
  upMsg: string,
): Promise<void> {
  const { data: prev } = await supabase
    .from("service_health_checks")
    .select("status")
    .eq("service", service)
    .order("checked_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (row.status === "down" && prev && prev.status !== "down") {
    await supabase.from("integration_alerts_log").insert({
      tenant_id: DAVID_TENANT,
      provider,
      alert_type: "quota_out",
      reason: downMsg,
    });
    await supabase
      .rpc("claude_notify_david", { p_message: `🚨 ${downMsg}` })
      .then(
        () => {},
        () => {},
      );
  }
  if (row.status === "ok" && prev && prev.status === "down") {
    await supabase.from("integration_alerts_log").insert({
      tenant_id: DAVID_TENANT,
      provider,
      alert_type: "reconnected",
      reason: upMsg,
    });
  }
}
