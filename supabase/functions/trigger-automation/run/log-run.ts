import {
  deliverPendingLeadAlertFailureNotifications,
  isLeadAlertSendWhatsappFailure,
  queueLeadAlertFailureNotification,
} from "../../_shared/lead-alert-failure-notify.ts";

type StepOutcome = { success?: boolean; error?: string; action_type?: string };

/**
 * A flow reports per-step results, so the run is only a success when every
 * step succeeded. Without this a run whose only action failed was logged
 * green and the failure was buried inside the response payload.
 */
export function failedFlowSteps(response: unknown): Array<StepOutcome> {
  const flowStepResults = (response as { steps?: Array<StepOutcome> } | null)
    ?.steps;
  return Array.isArray(flowStepResults)
    ? flowStepResults.filter((step) => step?.success === false)
    : [];
}

function failureText(failedSteps: Array<StepOutcome>) {
  return failedSteps.map((step) => step?.error || "שלב נכשל").join(" | ");
}

/** Tells the client's team when a lead alert's WhatsApp send failed. */
async function notifyLeadAlertFailure(
  supabase: any,
  logId: string,
  automation: any,
  failedSteps: Array<StepOutcome>,
  payloadData: any,
) {
  if (!isLeadAlertSendWhatsappFailure(null, failedSteps, payloadData)) {
    return;
  }
  await queueLeadAlertFailureNotification(supabase, {
    automation_log_id: logId,
    tenant_id: automation.tenant_id,
    client_phone: payloadData?.client_phone ?? null,
    lead_name: payloadData?.lead_name ?? payloadData?.contact_name ?? null,
    client_name: payloadData?.client_name ?? null,
    error_message: failureText(failedSteps),
  });
  await deliverPendingLeadAlertFailureNotifications(supabase).catch((err) => {
    console.error("[lead-alert-failure] immediate notify failed:", err);
  });
}

/** Writes the run's automation_logs row; a failed lead alert also notifies. */
export async function logRun(
  supabase: any,
  automation: any,
  payloadData: any,
  response: unknown,
  failedSteps: Array<StepOutcome>,
  executionTime: number,
) {
  const succeeded = failedSteps.length === 0;
  await supabase
    .from("automation_logs")
    .insert({
      automation_id: automation.id,
      success: succeeded,
      error_message: succeeded ? null : failureText(failedSteps),
      payload: payloadData,
      response: response,
      execution_time_ms: executionTime,
    })
    .select("id")
    .single()
    .then(async ({ data: logRow }: { data: { id?: string } | null }) => {
      if (succeeded || !logRow?.id) {
        return;
      }
      await notifyLeadAlertFailure(
        supabase,
        logRow.id,
        automation,
        failedSteps,
        payloadData,
      );
    })
    .catch((err: unknown) => {
      console.error("[lead-alert-failure] log insert hook failed:", err);
    });
}
