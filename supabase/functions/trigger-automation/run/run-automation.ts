import { impliedStatusKind } from "../../_shared/automation-status/triggers.ts";
import { skipLogMessage } from "../../_shared/automations/skipped-run-log.ts";
import { checkConditions } from "../conditions.ts";
import { runFlow } from "../flow/run-flow.ts";
import { FacebookLeadClaim } from "./facebook-claim.ts";
import { runLegacyAction } from "./legacy-action.ts";
import { failedFlowSteps, logRun } from "./log-run.ts";
import { type RunContext, runTriggerType } from "./run-context.ts";

/** Whether the automation's own conditions accept this event. */
function conditionsMet(context: RunContext, automation: any) {
  if (
    !automation.conditions ||
    Object.keys(automation.conditions).length === 0
  ) {
    return true;
  }
  const { payloadData } = context;
  const triggerType = runTriggerType(context, automation);
  return checkConditions(
    automation.conditions,
    {
      ...payloadData,
      status_kind: payloadData?.status_kind || impliedStatusKind(triggerType),
    },
    triggerType,
  );
}

/** Logs that another run already took this Facebook lead. */
async function logDuplicateLead(
  context: RunContext,
  automation: any,
  startTime: number,
) {
  await context.supabase.from("automation_logs").insert({
    automation_id: automation.id,
    success: true,
    error_message: skipLogMessage("duplicate_facebook_leadgen"),
    payload: context.payloadData,
    response: { skipped: "duplicate_facebook_leadgen" },
    execution_time_ms: Date.now() - startTime,
  });
  return { skipped: true, reason: "duplicate_facebook_leadgen" };
}

/** Runs one matched automation (a flow or a single action) and logs it. */
export async function runAutomation(context: RunContext, automation: any) {
  const { supabase, requestBody, payloadData, tenantId } = context;
  const startTime = Date.now();
  const facebookLeadgenId = payloadData?.facebook_leadgen_id;
  const claim = new FacebookLeadClaim(
    supabase,
    tenantId,
    automation.id,
    facebookLeadgenId,
  );

  try {
    if (!conditionsMet(context, automation)) {
      return;
    }
    const isTestRunForDedup =
      Boolean(requestBody.automationId) && Boolean(payloadData?.test);
    // A resumed run's lead was claimed when the run started.
    if (
      facebookLeadgenId &&
      !isTestRunForDedup &&
      !context.resumeAfterStepId &&
      (await claim.isDuplicate(payloadData))
    ) {
      return await logDuplicateLead(context, automation, startTime);
    }

    let response: any;
    if (automation.is_flow) {
      const flow = await runFlow(context, automation, claim, startTime);
      if ("skipped" in flow) {
        return flow.skipped;
      }
      response = flow.response;
    } else {
      // Non-flow: execute single action as before
      response = await runLegacyAction(
        supabase,
        context.runCaller,
        tenantId,
        automation,
        payloadData,
        runTriggerType(context, automation),
      );
    }

    const executionTime = Date.now() - startTime;
    const failedSteps = failedFlowSteps(response);
    const succeeded = failedSteps.length === 0;
    if (!succeeded) {
      await claim.release();
    }
    await logRun(
      supabase,
      automation,
      payloadData,
      response,
      failedSteps,
      executionTime,
    );
    return { success: succeeded, automation_id: automation.id, response };
  } catch (error) {
    await claim.release();
    const executionTime = Date.now() - startTime;
    console.error(`Error executing automation ${automation.id}:`, error);
    const errorMessage =
      error instanceof Error ? error.message : "Unknown error";
    await supabase.from("automation_logs").insert({
      automation_id: automation.id,
      success: false,
      error_message: errorMessage,
      payload: payloadData,
      execution_time_ms: executionTime,
    });
    return {
      success: false,
      automation_id: automation.id,
      error: errorMessage,
    };
  }
}
