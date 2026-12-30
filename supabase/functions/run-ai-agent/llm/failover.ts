import type { DbClient } from "../../_shared/supabase-clients.ts";
import { llmEndpoint } from "../../_shared/llm-endpoint.ts";

/**
 * Logs a provider switch, once per tenant per 30 minutes. A backup that took over messages
 * nobody; only an org left with no working provider does (_shared/ai-outage/alert.ts).
 */
export async function recordProviderFailover(
  supabase: DbClient,
  tenantId: string,
  fromLabel: string,
  toLabel: string,
  reason: string,
) {
  try {
    const since = new Date(Date.now() - 30 * 60 * 1000).toISOString();
    const { data: recent, error: lookupError } = await supabase
      .from("integration_alerts_log")
      .select("id")
      .eq("tenant_id", tenantId)
      .eq("alert_type", "provider_failover")
      .gte("fired_at", since)
      .limit(1);
    if (lookupError) {
      throw new Error("lookup");
    }

    if (recent?.length) {
      return;
    }
    const { error: insertError } = await supabase
      .from("integration_alerts_log")
      .insert({
        tenant_id: tenantId,
        provider: llmEndpoint(toLabel).provider,
        alert_type: "provider_failover",
        reason: `כרמן עברה אוטומטית מ-${fromLabel} ל-${toLabel} (${reason})`,
      });
    if (insertError) {
      throw new Error("insert");
    }
  } catch {
    // Reporting is best-effort; never include provider responses or keys in logs.
    console.error("[AGENT] Provider failover reporting failed");
  }
}
