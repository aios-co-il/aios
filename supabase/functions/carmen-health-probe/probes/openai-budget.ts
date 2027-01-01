import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import { SYSTEM_AI_TENANT_ID } from "../../_shared/openai/resolve-key.ts";
import { ownSavedSettings } from "../../_shared/org-keys/key-settings.ts";
import { serviceClient } from "../../_shared/supabase-clients.ts";
import { DAVID_TENANT } from "../config.ts";

/**
 * 3c. Monthly budget guard — warn at 80%, alert + WhatsApp at 95%.
 * The budget is monthly_budget_usd in the llm integration settings of AIOS's own org.
 */
export async function checkOpenAIBudget(
  supabase: SupabaseClient,
): Promise<void> {
  try {
    const settings = await ownSavedSettings(
      serviceClient(),
      SYSTEM_AI_TENANT_ID,
    );
    const budget = Number(settings.monthly_budget_usd ?? 0);
    if (budget > 0) {
      const monthStart = new Date();
      monthStart.setUTCDate(1);
      monthStart.setUTCHours(0, 0, 0, 0);
      const since = monthStart.toISOString();
      async function sumOf(table: string, col: string) {
        const { data } = await supabase
          .from(table)
          .select(col)
          .gte("created_at", since)
          .limit(20000);
        return (data ?? []).reduce(
          (s: number, r: Record<string, unknown>) => s + Number(r[col] ?? 0),
          0,
        );
      }
      const spent =
        (await sumOf("ai_usage_log", "cost_usd")) +
        (await sumOf("agent_action_log", "cost_usd")) +
        (await sumOf("marketing_runs", "cost_usd"));
      const pct = (spent / budget) * 100;
      for (const [threshold, type] of [
        [95, "budget_95"],
        [80, "budget_80"],
      ] as const) {
        if (pct < threshold) {
          continue;
        }
        const { data: already } = await supabase
          .from("integration_alerts_log")
          .select("id")
          .eq("provider", "openai")
          .eq("alert_type", type)
          .gte("fired_at", since)
          .limit(1);
        if (already?.length) {
          break;
        } // highest crossed threshold alerts once/month
        await supabase.from("integration_alerts_log").insert({
          tenant_id: DAVID_TENANT,
          provider: "openai",
          alert_type: type,
          reason: `שימוש AI החודש: $${spent.toFixed(2)} מתוך תקציב $${budget} (${pct.toFixed(0)}%)`,
        });
        if (type === "budget_95") {
          await supabase
            .rpc("claude_notify_david", {
              p_message: `⚠️ רגע לפני שנגמר: השימוש ב-AI הגיע ל-${pct.toFixed(0)}% מהתקציב החודשי ($${spent.toFixed(2)} מתוך $${budget}). כדאי לטעון קרדיט ב-OpenAI.`,
            })
            .then(
              () => {},
              (e: unknown) => console.error("[probe] notify failed", e),
            );
        }
        break;
      }
    }
  } catch (e) {
    console.error("[probe] budget check failed", e);
  }
}
