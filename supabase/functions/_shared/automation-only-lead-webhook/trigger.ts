/** Runs the lead alert's flow through trigger-automation. */
import type { AutomationOnlyLeadResult } from "./types.ts";

/** Posts the lead to trigger-automation with the service key; 502 when it fails. */
export async function triggerLeadAlert(
  supabaseUrl: string,
  serviceKey: string,
  run: {
    automationId: string;
    tenantId: string;
    source: string;
    data: Record<string, unknown>;
    clientId: string | null;
  },
): Promise<AutomationOnlyLeadResult> {
  const triggerResponse = await fetch(
    `${supabaseUrl}/functions/v1/trigger-automation`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${serviceKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        automationId: run.automationId,
        tenant_id: run.tenantId,
        source: run.source,
        data: run.data,
      }),
    },
  );
  const triggerResult = await triggerResponse.json().catch(() => ({}));
  if (!triggerResponse.ok || triggerResult?.error) {
    console.error("automation-only lead webhook trigger failed", triggerResult);
    return {
      status: 502,
      body: {
        error: triggerResult?.error || "automation_trigger_failed",
        crm_lead_created: false,
      },
    };
  }

  return {
    status: 200,
    body: {
      success: true,
      automation_id: run.automationId,
      client_id: run.clientId,
      crm_lead_created: false,
      trigger: triggerResult,
    },
  };
}
