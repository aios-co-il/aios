import { fireIntegrationAlert } from "../../_shared/fireIntegrationAlert.ts";
import type { InsightsDb, InsightsTable } from "../context.ts";
import { activeAgent } from "./agent.ts";
import type { AlertInput } from "./run-alerts.ts";

const STATUS_LABELS: Record<string, string> = {
  disabled: "חשבון מושבת",
  unsettled: "בעיית חיוב (חוב לא משולם)",
  pending_settlement: "ממתין להסדר תשלום",
  pending_risk_review: "בבדיקת סיכון",
  closed: "חשבון סגור",
};

/**
 * When the ad account moves into a billing/disable state: a task for the
 * tenant's agent and a "blocked" integration alert. (The direct WhatsApp
 * fallback to the operator was switched off on 2026-05-11, operator
 * request: it repeated for inactive accounts without deduplication.)
 */
export async function alertAccountProblem(
  supabase: InsightsDb,
  table: InsightsTable,
  input: AlertInput,
): Promise<void> {
  const { account, adAccountId } = input;
  try {
    if (
      !Object.hasOwn(STATUS_LABELS, account.status) ||
      account.status === input.previousAccountStatus
    ) {
      return;
    }
    const statusLabel = STATUS_LABELS[account.status];
    const agent = await activeAgent(supabase, table.tenant_id);
    if (agent) {
      await supabase.from("agent_tasks").insert({
        tenant_id: table.tenant_id,
        agent_id: agent.id,
        title: `🚨 בעיית חיוב/חשבון מודעות — ${table.name}`,
        description: `חשבון המודעות של "${table.name}" (${adAccountId}) נכנס למצב: ${statusLabel}.\nסיבה: ${account.disableReason || "לא צוינה"}.\nיש לבדוק את אמצעי התשלום בפייסבוק ולעדכן את הלקוח.`,
        status: "open",
        priority: 1,
        task_mode: "anomaly_alert",
      });
    }
    await fireIntegrationAlert({
      tenant_id: table.tenant_id,
      provider: "facebook",
      alert_type: "blocked",
      account_id: adAccountId,
      account_name: table.name,
      reason: account.disableReason || statusLabel,
    });
  } catch (billingErr: unknown) {
    console.error(
      `[billing-alert] ${table.name}:`,
      (billingErr as { message?: string })?.message,
    );
  }
}
